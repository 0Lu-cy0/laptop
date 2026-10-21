import api from "./api";

export interface Coupon {
	id: string;
	code: string;
	name: string;
	description?: string;
	type: "PERCENTAGE" | "FIXED_AMOUNT";
	value: number;
	minOrderAmount?: number;
	maxDiscountAmount?: number;
	usageLimit?: number;
	usedCount: number;
	startDate: string;
	endDate: string;
	status: "ACTIVE" | "INACTIVE" | "EXPIRED";
	isFirstOrderOnly: boolean;
	applicableCategories?: string[];
	applicableBrands?: string[];
	applicableProducts?: string[];
}

export interface CouponSuggestion {
	coupon: Coupon;
	discount: number;
	finalTotal: number;
	canApply: boolean;
	reason?: string;
}

export interface CouponSuggestionsRequest {
	orderTotal: number;
	items: Array<{
		productId: string;
		categoryId?: string;
		brandId?: string;
		quantity: number;
		price: number;
	}>;
}

export const couponService = {
	// Get all available coupons (public)
	getAvailableCoupons: async (): Promise<Coupon[]> => {
		const response = await api.get("/coupons/available");
		return response.data.data;
	},

	// Get suggested coupons for order (auth required)
	getSuggestedCoupons: async (data: CouponSuggestionsRequest): Promise<CouponSuggestion[]> => {
		const response = await api.post("/coupons/suggestions", data);
		return response.data.data;
	},

	// Validate coupon
	validateCoupon: async (code: string, orderAmount: number): Promise<any> => {
		const response = await api.get(`/coupons/validate?code=${code}&orderAmount=${orderAmount}`);
		return response.data.data;
	},
};
