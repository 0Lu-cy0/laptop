export interface CreateProductRequest {
	name: string;
	sku: string;
	slug: string;
	description: string;
	price: number;
	stock: number;
	categoryId?: string;
	brandId?: string;
	categoryName?: string;
	brandName?: string;
	images?: string[];
	status?: "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
	specifications?: {
		processor?: string;
		ram?: string;
		storage?: string;
		display?: string;
		graphics?: string;
		weight?: string;
	};
}

export interface UpdateProductRequest {
	name?: string;
	sku?: string;
	slug?: string;
	description?: string;
	price?: number;
	stock?: number;
	categoryId?: string;
	brandId?: string;
	categoryName?: string;
	brandName?: string;
	status?: "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
	specifications?: {
		processor?: string;
		ram?: string;
		storage?: string;
		display?: string;
		graphics?: string;
		weight?: string;
	};
}
