import AppDataSource from "../config/database";
import { User } from "../entities/User";
import { Address } from "../entities/Address";
// Removed Wishlist import
import { Order, OrderStatus } from "../entities/Order";
import { Review } from "../entities/Review";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { UserRes } from "../dto/res/user.res";
import { AddressRes, AddressListRes } from "../dto/res/address.res";
import { CreateAddressReq, UpdateAddressReq } from "../dto/req/address.req";
import { UploadService } from "./upload.service";
import bcrypt from "bcryptjs";
import { VALIDATION } from "../utils/validation/field.validation";

class UserService {
	private userRepo = AppDataSource.getRepository(User);

	async getProfile(userId: string): Promise<UserRes> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) {
			throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
		}

		// Map sang UserRes DTO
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

	// lấy profile theo id nguời dùng từ middleware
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

	async getAllUsers(page: number = 1, limit: number = 10, filters?: { role?: string; status?: string }) {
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

	// lấy 3 avt gần nhất mới update
	async getAvatarHistory(userId: string): Promise<Array<{ url: string; uploadedAt: Date }>> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		return (user.avatarHistory || []).map((item) => ({ url: item.url, uploadedAt: item.uploadedAt }));
	}

	// Đổi mật khẩu
	async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		// Kiểm tra mật khẩu hiện tại
		const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
		if (!isCurrentPasswordValid) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Current password is incorrect");
		}

		// Validate mật khẩu mới
		if (!VALIDATION.isPasswordStrong(newPassword)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "New password does not meet strength requirements");
		}

		// Hash và lưu mật khẩu mới
		user.password = await bcrypt.hash(newPassword, 10);
		await this.userRepo.save(user);
	}

	// Quản lý địa chỉ
	async getAddresses(userId: string): Promise<AddressListRes> {
		const addressRepo = AppDataSource.getRepository(Address);
		const addresses = await addressRepo.find({
			where: { userId },
			order: { isDefault: "DESC", createdAt: "DESC" },
		});
		return AddressListRes.fromEntities(addresses);
	}

	async addAddress(userId: string, addressData: CreateAddressReq): Promise<AddressRes> {
		const addressRepo = AppDataSource.getRepository(Address);

		// Validate required fields
		const requiredFields = ["fullName", "phoneNumber", "ward", "district", "street"];
		const missingFields = requiredFields.filter((field) => !addressData[field as keyof CreateAddressReq]);

		if (missingFields.length > 0) {
			throw new ApiException(
				ErrorCode.VALIDATION_NULL_VALUES,
				`Thiếu các trường bắt buộc: ${missingFields.join(", ")}`,
			);
		}

		// Kiểm tra xem user đã có địa chỉ nào chưa
		const existingAddressesCount = await addressRepo.count({ where: { userId } });
		const isFirstAddress = existingAddressesCount === 0;

		// Nếu đây là địa chỉ đầu tiên hoặc được set làm mặc định
		const shouldBeDefault = addressData.isDefault || isFirstAddress;

		if (shouldBeDefault) {
			// Bỏ default của các địa chỉ khác
			await addressRepo.update({ userId, isDefault: true }, { isDefault: false });
		}

		// Map request fields to entity fields
		const address = addressRepo.create({
			recipientName: addressData.fullName,
			recipientPhone: addressData.phoneNumber,
			streetAddress: addressData.street,
			ward: addressData.ward,
			district: addressData.district,
			city: addressData.province || addressData.city || "", // Support both field names
			postalCode: addressData.postalCode,
			isDefault: shouldBeDefault, // Tự động set default cho địa chỉ đầu tiên
			type: addressData.type || "HOME",
			notes: addressData.notes,
			userId,
		});

		const savedAddress = await addressRepo.save(address);
		return AddressRes.fromEntity(savedAddress);
	}

	async updateAddress(userId: string, addressId: string, updateData: UpdateAddressReq) {
		const addressRepo = AppDataSource.getRepository(Address);

		const address = await addressRepo.findOne({
			where: { id: addressId, userId },
		});

		if (!address) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Address not found");
		}

		// Nếu set làm mặc định, bỏ default của các địa chỉ khác
		if (updateData.isDefault) {
			await addressRepo.update({ userId, isDefault: true }, { isDefault: false });
		}

		// Map request fields to entity fields (same as addAddress)
		if (updateData.fullName !== undefined) address.recipientName = updateData.fullName;
		if (updateData.phoneNumber !== undefined) address.recipientPhone = updateData.phoneNumber;
		if (updateData.street !== undefined) address.streetAddress = updateData.street;
		if (updateData.ward !== undefined) address.ward = updateData.ward;
		if (updateData.district !== undefined) address.district = updateData.district;
		if (updateData.province !== undefined) address.city = updateData.province;
		if (updateData.city !== undefined) address.city = updateData.city;
		if (updateData.postalCode !== undefined) address.postalCode = updateData.postalCode;
		if (updateData.isDefault !== undefined) address.isDefault = updateData.isDefault;
		if (updateData.type !== undefined) address.type = updateData.type;
		if (updateData.notes !== undefined) address.notes = updateData.notes;

		const savedAddress = await addressRepo.save(address);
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

	// ✅ REMOVED - Wishlist service methods đã được xóa

	// ✅ REMOVED - Order service methods đã được xóa vì trùng lặp
	// - getUserOrders -> USE OrderService.getMyOrders
	// - getOrderDetail -> USE OrderService.getOrderById
	// - cancelOrder -> USE OrderService.cancelOrder

	// Quản lý đánh giá
	async getUserReviews(userId: string) {
		const reviewRepo = AppDataSource.getRepository(Review);

		return await reviewRepo.find({
			where: { userId },
			relations: ["product", "product.images"],
			order: { createdAt: "DESC" },
		});
	}

	// Admin functions
	async updateUserStatus(userId: string, status: string) {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		// Validate status
		const validStatuses = ["active", "inactive", "blocked", "pending"];
		if (!validStatuses.includes(status)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Invalid status");
		}

		user.accountStatus = status as any;
		return await this.userRepo.save(user);
	}

	// optimized unified updateProfile: partial update + optional avatar upload
	async updateProfile(userId: string, updateData: Partial<User>, file?: Express.Multer.File): Promise<UserRes> {
		const user = await this.userRepo.findOneBy({ id: userId });
		if (!user) throw new ApiException(ErrorCode.NOT_FOUND, "User not found");

		if (user.role === "admin") throw new ApiException(ErrorCode.AdminActionNotAllowedException);

		// Helper to check meaningful value
		const isMeaningful = (v: any) => v !== undefined && v !== null && !(typeof v === "string" && v.trim() === "");

		// Collect only allowed updatable keys from updateData
		const forbidden = new Set(["id", "createdAt", "avatar", "avatarHistory", "role", "accountStatus"]);
		const updatableKeys = Object.keys(updateData || {}).filter(
			(k) => !forbidden.has(k) && isMeaningful((updateData as any)[k]),
		);

		// No-op if nothing provided and no file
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

		// Phone validation + uniqueness (only if phone provided and changed)
		if (isMeaningful((updateData as any).phoneNumber) && (updateData as any).phoneNumber !== user.phoneNumber) {
			VALIDATION.isPhoneNumberValid(String((updateData as any).phoneNumber));
			const existing = await this.userRepo.findOneBy({ phoneNumber: (updateData as any).phoneNumber });
			if (existing && existing.id !== userId)
				throw new ApiException(ErrorCode.BAD_REQUEST, "Phone number already exists");
		}

		// Password handling (validate & hash)
		if (isMeaningful((updateData as any).password)) {
			const raw = String((updateData as any).password);
			if (!VALIDATION.isPasswordStrong(raw))
				throw new ApiException(ErrorCode.BAD_REQUEST, "Password does not meet strength requirements");
			(user as any).password = await bcrypt.hash(raw, 10);
		}

		// Apply other fields
		for (const key of updatableKeys) {
			if (key === "password") continue; // already handled
			(user as any)[key] = (updateData as any)[key];
		}

		// Prepare avatar upload if file present
		let newlyUploaded: { url: string; publicId: string } | null = null;
		let toDeletePublicIds: string[] = [];
		if (file) {
			newlyUploaded = await UploadService.uploadAvatar(file, userId);

			// Prepare new history array but don't delete old ones yet
			const prevHistory = Array.isArray(user.avatarHistory) ? [...user.avatarHistory] : [];
			const newEntry = {
				url: newlyUploaded.url,
				publicId: newlyUploaded.publicId,
				uploadedAt: new Date(),
			} as any;
			const newHistory = [newEntry, ...prevHistory];

			if (newHistory.length > 3) {
				const overflow = newHistory.slice(3);
				// mark publicIds to delete after successful save
				toDeletePublicIds = overflow.map((i) => i.publicId).filter(Boolean);
			}

			user.avatarHistory = newHistory.slice(0, 3);
			user.avatar = newlyUploaded.url;
		}

		// Save in DB. If save fails and we uploaded a new image, delete it to avoid orphaned image
		try {
			const saved = await this.userRepo.save(user);

			// After successful save: delete overflowed old avatars (best-effort)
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
			// rollback: delete newly uploaded image to avoid orphan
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

	// Get user's default address
	async getDefaultAddress(userId: string): Promise<Address | null> {
		const addressRepo = AppDataSource.getRepository(Address);
		const defaultAddress = await addressRepo.findOne({
			where: { userId, isDefault: true },
		});
		return defaultAddress;
	}
}

export default new UserService();
