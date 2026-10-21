import { Coupon, CouponType, CouponStatus } from "../../entities/Coupon";
import ApiResponse from "./api.response";

export class CouponRes {
	id: string;
	code: string;
	name: string;
	description?: string;
	type: CouponType;
	value: number;
	minOrderAmount: number;
	maxDiscountAmount?: number;
	usageLimit: number;
	usedCount: number;
	startDate: string;
	endDate: string;
	status: CouponStatus;
	isFirstOrderOnly: boolean;
	applicableCategories?: string[];
	applicableBrands?: string[];
	applicableProducts?: string[];
	createdAt: string;
	updatedAt: string;

	static fromEntity(coupon: Coupon): CouponRes {
		return {
			id: coupon.id,
			code: coupon.code,
			name: coupon.name,
			description: coupon.description,
			type: coupon.type,
			value: coupon.value,
			minOrderAmount: coupon.minOrderAmount,
			maxDiscountAmount: coupon.maxDiscountAmount,
			usageLimit: coupon.usageLimit,
			usedCount: coupon.usedCount,
			startDate: coupon.startDate.toISOString(),
			endDate: coupon.endDate.toISOString(),
			status: coupon.status,
			isFirstOrderOnly: coupon.isFirstOrderOnly,
			applicableCategories: coupon.applicableCategories,
			applicableBrands: coupon.applicableBrands,
			applicableProducts: coupon.applicableProducts,
			createdAt: coupon.createdAt.toISOString(),
			updatedAt: coupon.updatedAt.toISOString(),
		};
	}
}

export class CouponListRes {
	coupons: CouponRes[];
	totalCount: number;
	currentPage: number;
	totalPages: number;

	constructor(coupons: Coupon[], totalCount: number, page: number, limit: number) {
		this.coupons = coupons.map((coupon) => CouponRes.fromEntity(coupon));
		this.totalCount = totalCount;
		this.currentPage = page;
		this.totalPages = Math.ceil(totalCount / limit);
	}

	static toApiFormat(data: CouponListRes): ApiResponse<CouponListRes> {
		return ApiResponse.success(data, "Coupons retrieved successfully");
	}
}

export class CouponDetailRes {
	static toApiFormat(coupon: CouponRes): ApiResponse<CouponRes> {
		return ApiResponse.success(coupon, "Coupon retrieved successfully");
	}
}
