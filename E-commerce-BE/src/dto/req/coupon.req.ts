import { CouponType } from "../../entities/Coupon";

export class CreateCouponReq {
	code: string;
	name: string;
	description?: string;
	type: CouponType;
	value: number;
	minOrderAmount: number;
	maxDiscountAmount?: number;
	usageLimit: number;
	startDate: string; // ISO string format
	endDate: string; // ISO string format
	isFirstOrderOnly?: boolean;
	applicableCategories?: string[];
	applicableBrands?: string[];
	applicableProducts?: string[];

	constructor(body: any) {
		this.code = body.code;
		this.name = body.name;
		this.description = body.description;
		this.type = body.type;
		this.value = parseFloat(body.value);
		this.minOrderAmount = parseFloat(body.minOrderAmount);
		this.maxDiscountAmount = body.maxDiscountAmount ? parseFloat(body.maxDiscountAmount) : undefined;
		this.usageLimit = parseInt(body.usageLimit);
		this.startDate = body.startDate;
		this.endDate = body.endDate;
		this.isFirstOrderOnly = body.isFirstOrderOnly || false;
		this.applicableCategories = body.applicableCategories;
		this.applicableBrands = body.applicableBrands;
		this.applicableProducts = body.applicableProducts;
	}
}

export class UpdateCouponReq {
	code?: string;
	name?: string;
	description?: string;
	type?: CouponType;
	value?: number;
	minOrderAmount?: number;
	maxDiscountAmount?: number;
	usageLimit?: number;
	startDate?: string; // ISO string format
	endDate?: string; // ISO string format
	isFirstOrderOnly?: boolean;
	applicableCategories?: string[];
	applicableBrands?: string[];
	applicableProducts?: string[];

	constructor(body: any) {
		this.code = body.code;
		this.name = body.name;
		this.description = body.description;
		this.type = body.type;
		this.value = body.value ? parseFloat(body.value) : undefined;
		this.minOrderAmount = body.minOrderAmount ? parseFloat(body.minOrderAmount) : undefined;
		this.maxDiscountAmount = body.maxDiscountAmount ? parseFloat(body.maxDiscountAmount) : undefined;
		this.usageLimit = body.usageLimit ? parseInt(body.usageLimit) : undefined;
		this.startDate = body.startDate;
		this.endDate = body.endDate;
		this.isFirstOrderOnly = body.isFirstOrderOnly;
		this.applicableCategories = body.applicableCategories;
		this.applicableBrands = body.applicableBrands;
		this.applicableProducts = body.applicableProducts;
	}
}

export class CouponQueryReq {
	page?: number;
	limit?: number;
	search?: string;
	type?: CouponType;
	status?: string;
	sortBy?: string;
	sortOrder?: "ASC" | "DESC";

	constructor(query: any) {
		this.page = query.page ? parseInt(query.page) : 1;
		this.limit = query.limit ? parseInt(query.limit) : 10;
		this.search = query.search;
		this.type = query.type;
		this.status = query.status;
		this.sortBy = query.sortBy || "createdAt";
		this.sortOrder = query.sortOrder?.toUpperCase() === "ASC" ? "ASC" : "DESC";
	}
}
