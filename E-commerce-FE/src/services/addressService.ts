import api from "./api";

export interface Address {
	id: string;
	fullName: string;
	phoneNumber: string;
	street: string;
	ward: string;
	district: string;
	province: string;
	postalCode: string | null;
	isDefault: boolean;
	type: string;
	notes: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface CreateAddressRequest {
	fullName: string;
	phoneNumber: string;
	province: string;
	district: string;
	ward: string;
	street: string;
	isDefault?: boolean;
	notes?: string;
}

export interface UpdateAddressRequest extends CreateAddressRequest {
	// Same fields as create
}

class AddressService {
	async getAddresses(): Promise<Address[]> {
		const response = await api.get("/users/addresses");
		return response.data.data.addresses;
	}

	async addAddress(addressData: CreateAddressRequest): Promise<Address> {
		const response = await api.post("/users/addresses", addressData);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to add address");
		}
		return response.data.data;
	}

	async updateAddress(id: string, addressData: UpdateAddressRequest): Promise<Address> {
		const response = await api.put(`/users/addresses/${id}`, addressData);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to update address");
		}
		return response.data.data;
	}

	async deleteAddress(id: string): Promise<void> {
		const response = await api.delete(`/users/addresses/${id}`);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to delete address");
		}
	}
}

export const addressService = new AddressService();
