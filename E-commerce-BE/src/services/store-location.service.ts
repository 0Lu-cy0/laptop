import AppDataSource from "../config/database";
import { StoreLocation } from "../entities/StoreLocation";
import { StoreLocationRes } from "../dto/res/store-location.res";
import { CreateStoreLocationReq, UpdateStoreLocationReq } from "../dto/req/store-location.req";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

class StoreLocationService {
	private storeLocationRepo = AppDataSource.getRepository(StoreLocation);

	async getAllStoreLocations(): Promise<StoreLocationRes[]> {
		const locations = await this.storeLocationRepo.find({
			where: { isActive: true },
			order: { isMain: "DESC", createdAt: "DESC" },
		});
		return locations.map((loc) => StoreLocationRes.fromEntity(loc));
	}

	async getAllStoreLocationsAdmin(): Promise<StoreLocationRes[]> {
		const locations = await this.storeLocationRepo.find({
			order: { isMain: "DESC", createdAt: "DESC" },
		});
		return locations.map((loc) => StoreLocationRes.fromEntity(loc));
	}

	async getMainStoreLocation(): Promise<StoreLocationRes | null> {
		const location = await this.storeLocationRepo.findOne({
			where: { isMain: true, isActive: true },
		});
		return location ? StoreLocationRes.fromEntity(location) : null;
	}

	async getStoreLocationById(id: string): Promise<StoreLocationRes> {
		const location = await this.storeLocationRepo.findOne({
			where: { id },
		});

		if (!location) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Store location not found");
		}

		return StoreLocationRes.fromEntity(location);
	}

	async createStoreLocation(data: CreateStoreLocationReq): Promise<StoreLocationRes> {
		// Validate tại service: trước đây thiếu latitude/longitude (cột NOT NULL
		// ở DB) tràn xuống thành lỗi 500 nuốt nguyên nhân (lỗi A4). Trả 400 nêu
		// rõ trường nào thiếu/không hợp lệ.
		const invalid: string[] = [];
		const requiredStrings: Array<keyof CreateStoreLocationReq> = [
			"name",
			"address",
			"ward",
			"district",
			"city",
			"phone",
		];
		for (const field of requiredStrings) {
			const value = data[field];
			if (typeof value !== "string" || value.trim() === "") {
				invalid.push(field);
			}
		}

		const latitude =
			data.latitude === undefined || data.latitude === null ? NaN : Number(data.latitude);
		const longitude =
			data.longitude === undefined || data.longitude === null ? NaN : Number(data.longitude);
		if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
			invalid.push("latitude");
		}
		if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
			invalid.push("longitude");
		}

		if (invalid.length > 0) {
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				`Missing or invalid required field(s): ${invalid.join(", ")}`,
			);
		}

		if (data.isMain) {
			await this.storeLocationRepo.update({ isMain: true }, { isMain: false });
		}

		const location = this.storeLocationRepo.create({ ...data, latitude, longitude });
		const saved = await this.storeLocationRepo.save(location);

		return StoreLocationRes.fromEntity(saved);
	}

	async updateStoreLocation(id: string, data: UpdateStoreLocationReq): Promise<StoreLocationRes> {
		const location = await this.storeLocationRepo.findOne({
			where: { id },
		});

		if (!location) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Store location not found");
		}

		// Toạ độ nếu được gửi kèm khi sửa cũng phải hợp lệ — tránh ghi NaN/ngoài
		// khoảng xuống DB rồi lỗi 500 (cùng họ lỗi A4).
		const patch: UpdateStoreLocationReq = { ...data };
		if (data.latitude !== undefined) {
			const latitude = Number(data.latitude);
			if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
				throw new ApiException(
					ErrorCode.BAD_REQUEST,
					"Invalid latitude: must be a number between -90 and 90",
				);
			}
			patch.latitude = latitude;
		}
		if (data.longitude !== undefined) {
			const longitude = Number(data.longitude);
			if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
				throw new ApiException(
					ErrorCode.BAD_REQUEST,
					"Invalid longitude: must be a number between -180 and 180",
				);
			}
			patch.longitude = longitude;
		}

		if (data.isMain) {
			await this.storeLocationRepo.update({ isMain: true }, { isMain: false });
		}

		Object.assign(location, patch);
		const updated = await this.storeLocationRepo.save(location);

		return StoreLocationRes.fromEntity(updated);
	}

	async deleteStoreLocation(id: string): Promise<void> {
		const location = await this.storeLocationRepo.findOne({
			where: { id },
		});

		if (!location) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Store location not found");
		}

		if (location.isMain) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Cannot delete main store location");
		}

		await this.storeLocationRepo.remove(location);
	}
}

export default new StoreLocationService();
