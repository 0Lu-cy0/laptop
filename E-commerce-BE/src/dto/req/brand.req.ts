export class CreateBrandReq {
	name!: string;
	description?: string;
	logo?: string;
	country?: string;
	isActive?: boolean;
	sortOrder?: number;

	constructor(data: {
		name: string;
		description?: string;
		logo?: string;
		country?: string;
		isActive?: boolean;
		sortOrder?: number;
	}) {
		this.name = data.name;
		this.description = data.description;
		this.logo = data.logo;
		this.country = data.country;
		this.isActive = data.isActive ?? true;
		this.sortOrder = data.sortOrder ?? 0;
	}
}

export class UpdateBrandReq {
	name?: string;
	description?: string;
	logo?: string;
	country?: string;
	isActive?: boolean;
	sortOrder?: number;

	constructor(data: {
		name?: string;
		description?: string;
		logo?: string;
		country?: string;
		isActive?: boolean;
		sortOrder?: number;
	}) {
		this.name = data.name;
		this.description = data.description;
		this.logo = data.logo;
		this.country = data.country;
		this.isActive = data.isActive;
		this.sortOrder = data.sortOrder;
	}
}

export class BrandQueryReq {
	isActive?: boolean;
	search?: string;
	page?: number;
	limit?: number;

	constructor(
		data: {
			isActive?: boolean;
			search?: string;
			page?: number;
			limit?: number;
		} = {},
	) {
		this.isActive = data.isActive;
		this.search = data.search;
		this.page = data.page ?? 1;
		this.limit = data.limit ?? 10;
	}
}
