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

export const userService = {
	getMyProfile: async (): Promise<User> => {
		const response = await api.get("/users/myprofile");
		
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

	getUserById: async (id: string): Promise<User> => {
		const response = await api.get(`/users/${id}`);
		return response.data.data;
	},

	
	getAllUsers: async (params?: {
		page?: number;
		limit?: number;
		role?: string;
		status?: string;
		search?: string;
	}): Promise<{ users: User[]; pagination: any }> => {
		const response = await api.get("/users/admin/getAllUsers", { params });
		return response.data.data;
	},

	updateUserStatus: async (id: string, status: string): Promise<User> => {
		const response = await api.put(`/users/admin/users/${id}/status`, { status });
		return response.data.data;
	},

	updateUserRole: async (id: string, role: string): Promise<User> => {
		const response = await api.put(`/users/admin/users/${id}/role`, { role });
		return response.data.data;
	},
};
