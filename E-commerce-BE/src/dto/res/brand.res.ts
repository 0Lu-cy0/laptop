import { Brand } from "../../entities/Brand";

export class BrandRes {
	id!: string;
	name!: string;
	slug!: string;
	description?: string;
	logo?: string;
	country?: string;
	isActive!: boolean;
	sortOrder!: number;
	productCount?: number;

	constructor(data: {
		id: string;
		name: string;
		slug: string;
		description?: string;
		logo?: string;
		country?: string;
		isActive: boolean;
		sortOrder: number;
		productCount?: number;
	}) {
		this.id = data.id;
		this.name = data.name;
		this.slug = data.slug;
		this.description = data.description;
		this.logo = data.logo;
		this.country = data.country;
		this.isActive = data.isActive;
		this.sortOrder = data.sortOrder;
		this.productCount = data.productCount;
	}

	static fromEntity(brand: Brand & { productCount?: number }): BrandRes {
		return new BrandRes({
			id: brand.id,
			name: brand.name,
			slug: brand.slug,
			description: brand.description,
			logo: brand.logo,
			country: brand.country,
			isActive: brand.isActive,
			sortOrder: brand.sortOrder,
			productCount: brand.productCount,
		});
	}

	toApiFormat() {
		return {
			id: this.id,
			name: this.name,
			slug: this.slug,
			description: this.description,
			logo: this.logo,
			country: this.country,
			isActive: this.isActive,
			sortOrder: this.sortOrder,
			productCount: this.productCount,
		};
	}
}

export class BrandListRes {
	brands!: BrandRes[];
	total!: number;
	page!: number;
	limit!: number;
	totalPages!: number;

	constructor(data: { brands: BrandRes[]; total: number; page: number; limit: number }) {
		this.brands = data.brands;
		this.total = data.total;
		this.page = data.page;
		this.limit = data.limit;
		this.totalPages = Math.ceil(data.total / data.limit);
	}

	static fromEntities(
		brands: (Brand & { productCount?: number })[],
		total: number,
		page: number,
		limit: number,
	): BrandListRes {
		return new BrandListRes({
			brands: brands.map((brand) => BrandRes.fromEntity(brand)),
			total,
			page,
			limit,
		});
	}

	toApiFormat() {
		return {
			brands: this.brands.map((brand) => brand.toApiFormat()),
			pagination: {
				total: this.total,
				page: this.page,
				limit: this.limit,
				totalPages: this.totalPages,
			},
		};
	}
}
