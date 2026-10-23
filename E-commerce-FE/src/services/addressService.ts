import api from "./api";
import { getApiErrorMessage, logApiError } from "../utils/apiError";

export interface Address {
	id: string;
	fullName: string;
	phoneNumber: string;
	street: string;
	ward: string;
	district: string;
	province: string;
	provinceCode: number | null;
	wardCode: number | null;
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
	street: string;
	// Địa danh dạng text (tên chuẩn lấy từ danh mục khi có mã kèm theo).
	// Khi sửa địa chỉ cũ mà không đổi tỉnh/xã, các trường này được bỏ qua
	// (undefined) để BE giữ nguyên giá trị đã lưu.
	province?: string;
	district?: string;
	ward?: string;
	// Mã hành chính theo danh mục Tổng cục Thống kê (dropdown tỉnh → xã/phường).
	provinceCode?: number;
	wardCode?: number;
	isDefault?: boolean;
	notes?: string;
}

export interface UpdateAddressRequest extends CreateAddressRequest {
	
}

class AddressService {
	async getAddresses(): Promise<Address[]> {
		const response = await api.get("/users/addresses");
		return response.data.data.addresses;
	}

	async addAddress(addressData: CreateAddressRequest): Promise<Address> {
		const response = await api.post("/users/addresses", addressData).catch((error) => {
			logApiError("addressService.addAddress", error);
			throw new Error(getApiErrorMessage(error, "Failed to add address"));
		});
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to add address");
		}
		return response.data.data;
	}

	async updateAddress(id: string, addressData: UpdateAddressRequest): Promise<Address> {
		const response = await api.put(`/users/addresses/${id}`, addressData).catch((error) => {
			logApiError("addressService.updateAddress", error);
			throw new Error(getApiErrorMessage(error, "Failed to update address"));
		});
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
