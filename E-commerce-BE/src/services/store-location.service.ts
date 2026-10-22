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
		if (data.isMain) {
			await this.storeLocationRepo.update({ isMain: true }, { isMain: false });
		}

		const location = this.storeLocationRepo.create(data);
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

		if (data.isMain) {
			await this.storeLocationRepo.update({ isMain: true }, { isMain: false });
		}

		Object.assign(location, data);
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
