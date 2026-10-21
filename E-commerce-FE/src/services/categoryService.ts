import api from "./api";

export interface Category {
	id: string;
	name: string;
	slug: string;
	description?: string;
	image?: string;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface Brand {
	id: string;
	name: string;
	slug: string;
	description?: string;
	logo?: string;
	country?: string;
	isActive: boolean;
	sortOrder?: number;
	productCount?: number;
	createdAt: string;
	updatedAt: string;
}

export const categoryService = {
	getAllCategories: async (): Promise<Category[]> => {
		const response = await api.get("/categories");
		return response.data.data;
	},

	getAllBrands: async (): Promise<Brand[]> => {
		const response = await api.get("/brands");
		return response.data.data;
	},

	getCategoryById: async (id: string): Promise<Category> => {
		const response = await api.get(`/categories/${id}`);
		return response.data.data;
	},

	getCategoryBySlug: async (slug: string): Promise<Category> => {
		const response = await api.get(`/categories/slug/${slug}`);
		return response.data.data;
	},

	createCategory: async (categoryData: FormData): Promise<Category> => {
		const response = await api.post("/categories", categoryData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	updateCategory: async (id: string, categoryData: FormData): Promise<Category> => {
		const response = await api.put(`/categories/${id}`, categoryData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	deleteCategory: async (id: string): Promise<void> => {
		await api.delete(`/categories/${id}`);
	},
};

export const brandService = {
	getAllBrands: async (): Promise<Brand[]> => {
		const response = await api.get("/brands");
		return response.data.data;
	},

	getBrandById: async (id: string): Promise<Brand> => {
		const response = await api.get(`/brands/${id}`);
		return response.data.data;
	},

	getBrandBySlug: async (slug: string): Promise<Brand> => {
		const response = await api.get(`/brands/slug/${slug}`);
		return response.data.data;
	},

	createBrand: async (brandData: FormData): Promise<Brand> => {
		const response = await api.post("/brands", brandData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	updateBrand: async (id: string, brandData: FormData): Promise<Brand> => {
		const response = await api.put(`/brands/${id}`, brandData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return response.data.data;
	},

	deleteBrand: async (id: string): Promise<void> => {
		await api.delete(`/brands/${id}`);
	},
};
