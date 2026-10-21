export interface CreateProductRequest {
	name: string;
	sku: string;
	slug: string;
	description: string;
	price: number;
	stock: number;
	// Option 1: Truyền ID (cách cũ)
	categoryId?: string;
	brandId?: string;
	// Option 2: Truyền tên (cách mới, ưu tiên hơn)
	categoryName?: string;
	brandName?: string;
	images?: string[];
	status?: "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
	// Thông tin specifications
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
	// Option 1: Truyền ID (cách cũ)
	categoryId?: string;
	brandId?: string;
	// Option 2: Truyền tên (cách mới, ưu tiên hơn)
	categoryName?: string;
	brandName?: string;
	status?: "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
	// Thông tin specifications
	specifications?: {
		processor?: string;
		ram?: string;
		storage?: string;
		display?: string;
		graphics?: string;
		weight?: string;
	};
}
