import api from "./api";

export interface StoreLocation {
	id: string;
	name: string;
	address: string;
	ward: string;
	district: string;
	city: string;
	latitude: number;
	longitude: number;
	phone: string;
	email?: string;
	description?: string;
	openingHours?: string;
	isActive: boolean;
	isMain: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface CreateStoreLocationRequest {
	name: string;
	address: string;
	ward: string;
	district: string;
	city: string;
	latitude: number;
	longitude: number;
	phone: string;
	email?: string;
	description?: string;
	openingHours?: string;
	isActive?: boolean;
	isMain?: boolean;
}

export interface UpdateStoreLocationRequest extends Partial<CreateStoreLocationRequest> {}

class StoreLocationService {
	// Public APIs
	async getStoreLocations(): Promise<StoreLocation[]> {
		const response = await api.get("/store-locations");
		return response.data.data;
	}

	async getMainStoreLocation(): Promise<StoreLocation | null> {
		const response = await api.get("/store-locations/main");
		return response.data.data;
	}

	// Admin APIs
	async getAllStoreLocationsAdmin(): Promise<StoreLocation[]> {
		const response = await api.get("/store-locations/admin/all");
		return response.data.data;
	}

	async getStoreLocationById(id: string): Promise<StoreLocation> {
		const response = await api.get(`/store-locations/admin/${id}`);
		return response.data.data;
	}

	async createStoreLocation(data: CreateStoreLocationRequest): Promise<StoreLocation> {
		const response = await api.post("/store-locations/admin", data);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to create store location");
		}
		return response.data.data;
	}

	async updateStoreLocation(id: string, data: UpdateStoreLocationRequest): Promise<StoreLocation> {
		const response = await api.put(`/store-locations/admin/${id}`, data);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to update store location");
		}
		return response.data.data;
	}

	async deleteStoreLocation(id: string): Promise<void> {
		const response = await api.delete(`/store-locations/admin/${id}`);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to delete store location");
		}
	}
}

export const storeLocationService = new StoreLocationService();
