import axios from "axios";
import { Banner } from "../types";

const API_BASE_URL = "http://localhost:3052/api";

const bannerAPI = axios.create({
	baseURL: API_BASE_URL,
	withCredentials: true,
});

export interface BannersResponse {
	success: boolean;
	message: string;
	statusCode: number;
	data: {
		items: Banner[];
		total: number;
	};
}

export const bannerService = {
	getAllBanners: async (): Promise<BannersResponse> => {
		const response = await bannerAPI.get("/banners");
		return response.data;
	},

	getActiveBanners: async (): Promise<BannersResponse> => {
		const response = await bannerAPI.get("/banners?isActive=true");
		return response.data;
	},

	getBannerById: async (id: string): Promise<Banner> => {
		const response = await bannerAPI.get(`/banners/${id}`);
		return response.data.data;
	},

	createBanner: async (bannerData: FormData): Promise<Banner> => {
		const response = await bannerAPI.post("/banners", bannerData, {
			headers: {
				"Content-Type": "multipart/form-data",
			},
		});
		return response.data.data;
	},

	updateBanner: async (id: string, bannerData: FormData | Partial<Banner>): Promise<Banner> => {
		const response = await bannerAPI.put(`/banners/${id}`, bannerData, {
			headers:
				bannerData instanceof FormData
					? {
							"Content-Type": "multipart/form-data",
					  }
					: undefined,
		});
		return response.data.data;
	},

	deleteBanner: async (id: string): Promise<void> => {
		await bannerAPI.delete(`/banners/${id}`);
	},
};
