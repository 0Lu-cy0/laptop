import AppDataSource from "../config/database";
import { User } from "../entities/User";
import { UserRole } from "../common/UserRole";
import { Address } from "../entities/Address";
import { Order, OrderStatus } from "../entities/Order";
import { Review } from "../entities/Review";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { UserRes } from "../dto/res/user.res";
import { AddressRes, AddressListRes } from "../dto/res/address.res";
import { CreateAddressReq, UpdateAddressReq } from "../dto/req/address.req";
import { findProvince, findWard } from "../utils/administrative";
import { UploadService } from "./upload.service";
import bcrypt from "bcryptjs";
import { VALIDATION } from "../utils/validation/field.validation";
import { bumpTokenVersion } from "../utils/tokenRevocation";

class UserService {
	private userRepo = AppDataSource.getRepository(User);

	async getProfile(userId: string): Promise<UserRes> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) {
			throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
		}

		return new UserRes({
			userName: user.userName,
			email: user.email,
			phoneNumber: user.phoneNumber,
			fullName: user.fullName,
			avatar: user.avatar,
			gender: user.gender,
			dateOfBirth: user.dateOfBirth,
		});
	}

	async getUserById(userId: string): Promise<UserRes> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) {
			throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
		}

		return new UserRes({
			userName: user.userName,
			email: user.email,
			phoneNumber: user.phoneNumber,
			fullName: user.fullName,
			avatar: user.avatar,
			gender: user.gender,
		});
	}

	async getAllUsers(
		page: number = 1,
		limit: number = 10,
		filters?: { role?: string; status?: string; search?: string },
	) {
		const queryBuilder = this.userRepo
			.createQueryBuilder("user")
			.select([
				"user.id",
				"user.userName",
				"user.email",
				"user.accountStatus",
				"user.role",
				"user.phoneNumber",
				"user.fullName",
				"user.avatar",
				"user.createdAt",
				"user.updatedAt",
			]);

		if (filters?.role) {
			queryBuilder.andWhere("user.role = :role", { role: filters.role });
		}

		if (filters?.status) {
			queryBuilder.andWhere("user.accountStatus = :status", { status: filters.status });
		}

		// A14: trước đây BE không đọc tham số search ở bất kỳ tầng nào nên ô tìm
		// kiếm ở admin chết lặng. Tìm theo họ tên / email / SĐT / username.
		if (filters?.search) {
			queryBuilder.andWhere(
				"(user.fullName LIKE :search OR user.email LIKE :search OR user.phoneNumber LIKE :search OR user.userName LIKE :search)",
				{ search: `%${filters.search}%` },
			);
		}

		const [users, total] = await queryBuilder
			.skip((page - 1) * limit)
			.take(limit)
			.orderBy("user.createdAt", "DESC")
			.getManyAndCount();

		const userList = users.map((user) => ({
			id: user.id,
			userName: user.userName,
			email: user.email,
			phoneNumber: user.phoneNumber,
			fullName: user.fullName,
			avatar: user.avatar,
			accountStatus: user.accountStatus,
			role: user.role,
			createdAt: user.createdAt,
			updatedAt: user.updatedAt,
		}));

		return {
			users: userList,
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async getAvatarHistory(userId: string): Promise<Array<{ url: string; uploadedAt: Date }>> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		return (user.avatarHistory || []).map((item) => ({ url: item.url, uploadedAt: item.uploadedAt }));
	}

	async uploadAvatar(userId: string, file?: Express.Multer.File): Promise<{ url: string }> {
		if (!file) throw new ApiException(ErrorCode.BAD_REQUEST, "Avatar file is required");

		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		if (user.role === "admin") throw new ApiException(ErrorCode.AdminActionNotAllowedException);

		const newlyUploaded = await UploadService.uploadAvatar(file, userId);

		const prevHistory = Array.isArray(user.avatarHistory) ? [...user.avatarHistory] : [];
		const newEntry = {
			url: newlyUploaded.url,
			publicId: newlyUploaded.publicId,
			uploadedAt: new Date(),
		} as any;
		const newHistory = [newEntry, ...prevHistory];

		let toDeletePublicIds: string[] = [];
		if (newHistory.length > 3) {
			const overflow = newHistory.slice(3);
			toDeletePublicIds = overflow.map((i) => i.publicId).filter(Boolean);
		}

		user.avatarHistory = newHistory.slice(0, 3);
		user.avatar = newlyUploaded.url;

		try {
			const saved = await this.userRepo.save(user);

			if (toDeletePublicIds.length > 0) {
				UploadService.deleteMultipleImages(toDeletePublicIds).catch((err) => {
					console.error("Failed to delete old avatar(s)", err);
				});
			}

			return { url: saved.avatar as string };
		} catch (err) {
			try {
				await UploadService.deleteImage(newlyUploaded.publicId);
			} catch (e) {
				console.error("Failed to cleanup uploaded avatar after DB save failure:", e);
			}
			throw err;
		}
	}

	async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
		if (!isCurrentPasswordValid) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Current password is incorrect");
		}

		if (!VALIDATION.isPasswordStrong(newPassword)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "New password does not meet strength requirements");
		}

		user.password = await bcrypt.hash(newPassword, 10);
		await this.userRepo.save(user);

		// B3: thu hồi mọi token đã phát hành trước thời điểm đổi mật khẩu
		// (gồm cả phiên hiện tại) — người dùng phải đăng nhập lại bằng mật khẩu mới.
		await bumpTokenVersion(userId);
	}

	async getAddresses(userId: string): Promise<AddressListRes> {
		const addressRepo = AppDataSource.getRepository(Address);
		const addresses = await addressRepo.find({
			where: { userId },
			order: { isDefault: "DESC", createdAt: "DESC" },
		});
		return AddressListRes.fromEntities(addresses);
	}

	async addAddress(userId: string, addressData: CreateAddressReq): Promise<AddressRes> {
		const requiredFields = ["fullName", "phoneNumber", "street"];
		const missingFields = requiredFields.filter((field) => !addressData[field as keyof CreateAddressReq]);

		// Đường mới (dropdown hành chính): có mã thì phải đủ cặp và ward phải thuộc province.
		// Tên lưu xuống DB lấy từ danh mục TCTK, không tin tên do client gửi.
		const hasProvinceCode = addressData.provinceCode !== undefined && addressData.provinceCode !== null;
		const hasWardCode = addressData.wardCode !== undefined && addressData.wardCode !== null;
		let resolvedWard = addressData.ward;
		let resolvedCity = addressData.province || addressData.city || "";
		let provinceCode: number | undefined;
		let wardCode: number | undefined;

		if (hasProvinceCode || hasWardCode) {
			if (!hasProvinceCode || !hasWardCode) {
				throw new ApiException(
					ErrorCode.BAD_REQUEST,
					"Cần chọn cả tỉnh/thành phố và xã/phường",
				);
			}
			const province = findProvince(Number(addressData.provinceCode));
			if (!province) {
				throw new ApiException(
					ErrorCode.BAD_REQUEST,
					`Mã tỉnh/thành không hợp lệ: ${addressData.provinceCode}`,
				);
			}
			const ward = findWard(province.code, Number(addressData.wardCode));
			if (!ward) {
				throw new ApiException(
					ErrorCode.BAD_REQUEST,
					"Xã/phường không thuộc tỉnh/thành phố đã chọn",
				);
			}
			resolvedWard = ward.name;
			resolvedCity = province.name;
			provinceCode = province.code;
			wardCode = ward.code;
		} else {
			// Đường cũ (text tự do, tương thích payload không có mã): vẫn bắt buộc ward + tỉnh/thành.
			if (!addressData.ward) {
				missingFields.push("ward");
			}
			if (!addressData.province && !addressData.city) {
				missingFields.push("province");
			}
		}

		if (missingFields.length > 0) {
			throw new ApiException(
				ErrorCode.VALIDATION_NULL_VALUES,
				`Thiếu các trường bắt buộc: ${missingFields.join(", ")}`,
			);
		}

		VALIDATION.isPhoneNumberValid(String(addressData.phoneNumber));

		// Đếm địa chỉ đầu tiên + hạ mặc định cũ + lưu địa chỉ mới trong cùng một transaction,
		// để request đồng thời không thể tạo ra 2 địa chỉ mặc định
		const savedAddress = await AppDataSource.transaction(async (manager) => {
			const addressRepo = manager.getRepository(Address);

			const existingAddressesCount = await addressRepo.count({ where: { userId } });
			const isFirstAddress = existingAddressesCount === 0;

			const shouldBeDefault = addressData.isDefault || isFirstAddress;

			if (shouldBeDefault) {
				await addressRepo.update({ userId, isDefault: true }, { isDefault: false });
			}

			const address = addressRepo.create({
				recipientName: addressData.fullName,
				recipientPhone: addressData.phoneNumber,
				streetAddress: addressData.street,
				ward: resolvedWard,
				district: addressData.district ?? null,
				city: resolvedCity,
				provinceCode,
				wardCode,
				postalCode: addressData.postalCode,
				isDefault: shouldBeDefault,
				type: addressData.type || "HOME",
				notes: addressData.notes,
				userId,
			});

			return addressRepo.save(address);
		});

		return AddressRes.fromEntity(savedAddress);
	}

	async updateAddress(userId: string, addressId: string, updateData: UpdateAddressReq) {
		// Tìm địa chỉ + hạ mặc định cũ + lưu thay đổi trong cùng một transaction,
		// để request đồng thời không thể tạo ra 2 địa chỉ mặc định
		const savedAddress = await AppDataSource.transaction(async (manager) => {
			const addressRepo = manager.getRepository(Address);

			const address = await addressRepo.findOne({
				where: { id: addressId, userId },
			});

			if (!address) {
				throw new ApiException(ErrorCode.NOT_FOUND, "Address not found");
			}

			if (updateData.phoneNumber !== undefined) {
				VALIDATION.isPhoneNumberValid(String(updateData.phoneNumber));
			}

			if (updateData.isDefault) {
				await addressRepo.update({ userId, isDefault: true }, { isDefault: false });
			}

			if (updateData.fullName !== undefined) address.recipientName = updateData.fullName;
			if (updateData.phoneNumber !== undefined) address.recipientPhone = updateData.phoneNumber;
			if (updateData.street !== undefined) address.streetAddress = updateData.street;
			// Đường mã hành chính: gửi mã thì phải đủ cặp + ward thuộc province;
			// tên chuẩn lấy từ danh mục TCTK và district (cấp huyện cũ) được xoá.
			const hasProvinceCode = updateData.provinceCode !== undefined && updateData.provinceCode !== null;
			const hasWardCode = updateData.wardCode !== undefined && updateData.wardCode !== null;
			if (hasProvinceCode || hasWardCode) {
				if (!hasProvinceCode || !hasWardCode) {
					throw new ApiException(
						ErrorCode.BAD_REQUEST,
						"Cần chọn cả tỉnh/thành phố và xã/phường",
					);
				}
				const province = findProvince(Number(updateData.provinceCode));
				if (!province) {
					throw new ApiException(
						ErrorCode.BAD_REQUEST,
						`Mã tỉnh/thành không hợp lệ: ${updateData.provinceCode}`,
					);
				}
				const ward = findWard(province.code, Number(updateData.wardCode));
				if (!ward) {
					throw new ApiException(
						ErrorCode.BAD_REQUEST,
						"Xã/phường không thuộc tỉnh/thành phố đã chọn",
					);
				}
				address.city = province.name;
				address.ward = ward.name;
				address.provinceCode = province.code;
				address.wardCode = ward.code;
				address.district = null;
			} else {
				if (updateData.ward !== undefined) address.ward = updateData.ward;
				if (updateData.district !== undefined) address.district = updateData.district;
				if (updateData.province !== undefined) address.city = updateData.province;
				if (updateData.city !== undefined) address.city = updateData.city;
			}
			if (updateData.postalCode !== undefined) address.postalCode = updateData.postalCode;
			if (updateData.isDefault !== undefined) address.isDefault = updateData.isDefault;
			if (updateData.type !== undefined) address.type = updateData.type;
			if (updateData.notes !== undefined) address.notes = updateData.notes;

			return addressRepo.save(address);
		});

		return AddressRes.fromEntity(savedAddress);
	}

	async deleteAddress(userId: string, addressId: string): Promise<void> {
		const addressRepo = AppDataSource.getRepository(Address);

		const result = await addressRepo.delete({
			id: addressId,
			userId,
		});

		if (result.affected === 0) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Address not found");
		}
	}



	async getUserReviews(userId: string) {
		const reviewRepo = AppDataSource.getRepository(Review);

		return await reviewRepo.find({
			where: { userId },
			relations: ["product", "product.images"],
			order: { createdAt: "DESC" },
		});
	}

	async updateUserStatus(userId: string, status: string) {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		const validStatuses = ["active", "inactive", "blocked", "pending"];
		if (!validStatuses.includes(status)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Invalid status");
		}

		user.accountStatus = status as any;
		const saved = await this.userRepo.save(user);
		// B2: ban phải thu hồi luôn phiên đang sống — tái dùng đúng cơ chế B3
		// (bumpTokenVersion): mọi access/refresh token phát hành trước lúc ban
		// mang tv cũ → middleware (auth.middleware.ts:29,63) và refresh
		// (auth.service.ts:170) từ chối 401. Chỉ bump khi chuyển sang
		// "blocked"; các trạng thái khác không đụng phiên bản token (login đã
		// chặn blocked/inactive/pending bằng 403; unban thì lần đăng nhập sau
		// lấy tv hiện tại nên dùng được bình thường).
		// Thứ tự lưu-then-bump (như B3 changePassword): bump trước mà lưu lỗi
		// thì phiên hợp lệ bị giết oan dù user chưa bị ban. Bump lỗi thì throw
		// (không nuốt) để caller báo lỗi thay vì trả success giả — retry an
		// toàn vì bump chỉ là incr (xem báo cáo B2).
		if (status === "blocked") {
			await bumpTokenVersion(userId);
		}
		// A18: không trả hash mật khẩu trong response admin.
		const { password: _password, ...safeUser } = saved;
		return safeUser;
	}

	async updateUserRole(userId: string, role: string) {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		// Tập giá trị lấy đúng từ enum của entity User (UserRole), không hard-code
		// danh sách riêng — thêm role mới vào enum là endpoint tự nhận.
		const validRoles = Object.values(UserRole);
		if (!validRoles.includes(role as UserRole)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Invalid role");
		}

		user.role = role as UserRole;
		const saved = await this.userRepo.save(user);
		// A18: không trả hash mật khẩu trong response admin.
		const { password: _password, ...safeUser } = saved;
		return safeUser;
	}

	async updateProfile(userId: string, updateData: Partial<User>, file?: Express.Multer.File): Promise<UserRes> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		if (user.role === "admin") throw new ApiException(ErrorCode.AdminActionNotAllowedException);

		const isMeaningful = (v: any) => v !== undefined && v !== null && !(typeof v === "string" && v.trim() === "");

		const forbidden = new Set(["id", "createdAt", "avatar", "avatarHistory", "role", "accountStatus"]);
		const updatableKeys = Object.keys(updateData || {}).filter(
			(k) => !forbidden.has(k) && isMeaningful((updateData as any)[k]),
		);

		if (updatableKeys.length === 0 && !file) {
			return new UserRes({
				id: user.id,
				userName: user.userName,
				email: user.email,
				phoneNumber: user.phoneNumber,
				fullName: user.fullName,
				avatar: user.avatar,
				gender: user.gender,
			});
		}

		if (isMeaningful((updateData as any).phoneNumber) && (updateData as any).phoneNumber !== user.phoneNumber) {
			VALIDATION.isPhoneNumberValid(String((updateData as any).phoneNumber));
			const existing = await this.userRepo.findOneBy({ phoneNumber: (updateData as any).phoneNumber });
			if (existing && existing.id !== userId)
				throw new ApiException(ErrorCode.BAD_REQUEST, "Phone number already exists");
		}

		if (isMeaningful((updateData as any).password)) {
			const raw = String((updateData as any).password);
			if (!VALIDATION.isPasswordStrong(raw))
				throw new ApiException(ErrorCode.BAD_REQUEST, "Password does not meet strength requirements");
			(user as any).password = await bcrypt.hash(raw, 10);
		}

		for (const key of updatableKeys) {
			if (key === "password") continue;
			(user as any)[key] = (updateData as any)[key];
		}

		let newlyUploaded: { url: string; publicId: string } | null = null;
		let toDeletePublicIds: string[] = [];
		if (file) {
			newlyUploaded = await UploadService.uploadAvatar(file, userId);

			const prevHistory = Array.isArray(user.avatarHistory) ? [...user.avatarHistory] : [];
			const newEntry = {
				url: newlyUploaded.url,
				publicId: newlyUploaded.publicId,
				uploadedAt: new Date(),
			} as any;
			const newHistory = [newEntry, ...prevHistory];

			if (newHistory.length > 3) {
				const overflow = newHistory.slice(3);
				toDeletePublicIds = overflow.map((i) => i.publicId).filter(Boolean);
			}

			user.avatarHistory = newHistory.slice(0, 3);
			user.avatar = newlyUploaded.url;
		}

		try {
			const saved = await this.userRepo.save(user);

			if (toDeletePublicIds.length > 0) {
				UploadService.deleteMultipleImages(toDeletePublicIds).catch((err) => {
					console.error("Failed to delete old avatar(s)", err);
				});
			}

			return new UserRes({
				id: saved.id,
				userName: saved.userName,
				email: saved.email,
				phoneNumber: saved.phoneNumber,
				fullName: saved.fullName,
				avatar: saved.avatar,
				gender: saved.gender,
			});
		} catch (err) {
			if (newlyUploaded && newlyUploaded.publicId) {
				try {
					await UploadService.deleteImage(newlyUploaded.publicId);
				} catch (e) {
					console.error("Failed to cleanup uploaded avatar after DB save failure:", e);
				}
			}
			throw err;
		}
	}

	async getDefaultAddress(userId: string): Promise<Address | null> {
		const addressRepo = AppDataSource.getRepository(Address);
		const defaultAddress = await addressRepo.findOne({
			where: { userId, isDefault: true },
		});
		return defaultAddress;
	}
}

export default new UserService();
