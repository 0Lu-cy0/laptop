import api from "./api";

export interface AvatarHistory {
	url: string;
	uploadedAt: string;
}

export interface AvatarHistoryResponse {
	success: boolean;
	message: string;
	statusCode: number;
	data: AvatarHistory[];
}

class AvatarService {
	async getAvatarHistory(): Promise<AvatarHistory[]> {
		try {
			const response = await api.get<AvatarHistoryResponse>("/users/avatar/history");
			return response.data.data;
		} catch (error: any) {
			console.error("Error fetching avatar history:", error);
			throw new Error(error.response?.data?.message || "Failed to fetch avatar history");
		}
	}

	async uploadAvatar(file: File): Promise<string> {
		try {
			const formData = new FormData();
			formData.append("avatar", file);

			const response = await api.post("/users/avatar", formData, {
				headers: {
					"Content-Type": "multipart/form-data",
				},
			});

			return response.data.data.url;
		} catch (error: any) {
			console.error("Error uploading avatar:", error);
			throw new Error(error.response?.data?.message || "Failed to upload avatar");
		}
	}
}

export const avatarService = new AvatarService();
