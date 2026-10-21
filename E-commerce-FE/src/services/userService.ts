import api from "./api";
import { User } from "../types";

export interface UserAddress {
	id: string;
	recipientName: string;
	recipientPhone: string;
	streetAddress: string;
	ward: string;
	district: string;
	city: string;
	isDefault: boolean;
	type?: string;
	notes?: string;
}

export interface UserReview {
	id: string;
	productId: string;
	rating: number;
	comment: string;
	createdAt: string;
	product: any;
}

export const userService = {
	getMyProfile: async (): Promise<User> => {
		const response = await api.get("/users/myprofile");
		// Handle the nested response structure: data.data.user
		return response.data.data.user;
	},

	updateProfile: async (userData: FormData): Promise<User> => {
		const response = await api.put("/users/update-profile", userData, {
			headers: {
				"Content-Type": "multipart/form-data",
			},
		});
		return response.data.data;
	},

	changePassword: async (data: {
		currentPassword: string;
		newPassword: string;
		confirmPassword: string;
	}): Promise<void> => {
		await api.put("/users/change-password", data);
	},

	getAddresses: async (): Promise<UserAddress[]> => {
		const response = await api.get("/users/addresses");
		return response.data.data;
	},

	getDefaultAddress: async (): Promise<UserAddress | null> => {
		try {
			const response = await api.get("/users/default-address");
			return response.data.data;
		} catch (error: any) {
			if (error.response?.status === 404) {
				return null;
			}
			throw error;
		}
	},

	addAddress: async (address: Omit<UserAddress, "id">): Promise<UserAddress> => {
		const response = await api.post("/users/addresses", address);
		return response.data.data;
	},

	updateAddress: async (id: string, address: Partial<UserAddress>): Promise<UserAddress> => {
		const response = await api.put(`/users/addresses/${id}`, address);
		return response.data.data;
	},

	deleteAddress: async (id: string): Promise<void> => {
		await api.delete(`/users/addresses/${id}`);
	},

	getMyReviews: async (): Promise<UserReview[]> => {
		const response = await api.get("/users/reviews");
		return response.data.data;
	},

	getAvatarHistory: async (): Promise<string[]> => {
		const response = await api.get("/users/avatar/history");
		return response.data.data;
	},

	getUserById: async (id: string): Promise<User> => {
		const response = await api.get(`/users/${id}`);
		return response.data.data;
	},

	// Admin methods
	getAllUsers: async (params?: {
		page?: number;
		limit?: number;
		role?: string;
		status?: string;
	}): Promise<{ users: User[]; pagination: any }> => {
		const response = await api.get("/users/admin/getAllUsers", { params });
		return response.data.data;
	},

	updateUserStatus: async (id: string, status: string): Promise<User> => {
		const response = await api.put(`/users/admin/users/${id}/status`, { status });
		return response.data.data;
	},
};
