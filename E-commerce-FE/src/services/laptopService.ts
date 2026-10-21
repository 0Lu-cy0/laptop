import api from "./api";
import { Laptop } from "../types";

export const laptopService = {
	getAllLaptops: async (params?: {
		page?: number;
		limit?: number;
		categoryId?: string;
		brandId?: string;
		minPrice?: number;
		maxPrice?: number;
		search?: string;
		sortBy?: string;
		sortOrder?: string;
	}): Promise<{ products: Laptop[]; pagination: any }> => {
		const response = await api.get("/products", { params });
		return response.data.data;
	},

	getLaptopById: async (id: string): Promise<Laptop> => {
		const response = await api.get(`/products/${id}`);
		return response.data.data;
	},

	getLaptopBySlug: async (slug: string): Promise<Laptop> => {
		const response = await api.get(`/products/slug/${slug}`);
		return response.data.data;
	},

	createLaptop: async (laptopData: FormData): Promise<Laptop> => {
		const response = await api.post("/products", laptopData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	updateLaptop: async (id: string, laptopData: FormData): Promise<Laptop> => {
		const response = await api.put(`/products/${id}`, laptopData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	deleteLaptop: async (id: string): Promise<void> => {
		await api.delete(`/products/${id}`);
	},

	getFeaturedLaptops: async (): Promise<Laptop[]> => {
		const response = await api.get("/products", {
			params: { isFeatured: true, limit: 10 },
		});
		return response.data.data.products;
	},

	getNewArrivals: async (): Promise<Laptop[]> => {
		const response = await api.get("/products", {
			params: { isNewArrival: true, limit: 10 },
		});
		return response.data.data.products;
	},

	getBestSellers: async (): Promise<Laptop[]> => {
		const response = await api.get("/products", {
			params: { isBestSeller: true, limit: 10 },
		});
		return response.data.data.products;
	},

	generateSlug: async (name: string): Promise<{ slug: string }> => {
		const response = await api.post("/products/generate-slug", { name });
		return response.data.data;
	},

	checkAvailability: async (data: {
		sku?: string;
		slug?: string;
	}): Promise<{ skuAvailable: boolean; slugAvailable: boolean; available: boolean }> => {
		const response = await api.post("/products/check-availability", data);
		return response.data.data;
	},
};
