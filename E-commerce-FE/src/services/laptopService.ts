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
		status?: string;
		includeAllStatuses?: boolean;
	}): Promise<{ products: Laptop[]; pagination: any }> => {
		// A5: BE chỉ đọc tham số `sortField` (product.controller.ts), FE lâu nay
		// gửi `sortBy` nên sắp xếp không có tác dụng. Dịch tên tham số tại đây —
		// phía gọi (HomePage, URL ?sortBy=) giữ nguyên, chỉ tên trên dây đổi.
		const { sortBy, ...rest } = params ?? {};
		const response = await api.get("/products", {
			params: { ...rest, ...(sortBy ? { sortField: sortBy } : {}) },
		});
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
};
