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

const formatVndAmount = (amount: number) =>
	new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

// D3: BE trả lý do không áp dụng được dưới dạng MÃ nội bộ (validateCoupon —
// coupon.service.ts) và FE từng in thẳng mã đó lên giao diện ("MIN_ORDER").
// Dịch mọi mã đã biết sang câu tiếng Việt đúng bản chất; mã lạ dạng CODE
// thì dùng câu chung, không bao giờ in mã thô cho người dùng.
export const getCouponReasonText = (reason?: string, coupon?: Coupon): string => {
	if (!reason) return "Chưa đủ điều kiện áp dụng mã này";
	switch (reason) {
		case "MIN_ORDER":
			return coupon?.minOrderAmount
				? `Đơn hàng chưa đạt tối thiểu ${formatVndAmount(Number(coupon.minOrderAmount))} để áp dụng mã này`
				: "Đơn hàng chưa đạt giá trị tối thiểu để áp dụng mã này";
		case "NOT_FOUND":
			return "Mã giảm giá không tồn tại";
		case "INACTIVE":
			return "Mã giảm giá đang tạm ngừng áp dụng";
		case "EXPIRED":
			return "Mã giảm giá đã hết hạn hoặc chưa đến thời gian áp dụng";
		case "USAGE_LIMIT_EXCEEDED":
			return "Mã giảm giá đã hết lượt sử dụng";
		case "USER_USAGE_LIMIT_EXCEEDED":
			return "Bạn đã dùng hết lượt cho mã giảm giá này";
		case "NOT_FIRST_ORDER":
			return "Mã chỉ áp dụng cho đơn hàng đầu tiên";
		case "SCOPE_MISMATCH":
			return "Mã không áp dụng cho các sản phẩm trong đơn hàng này";
		default:
			return /^[A-Z0-9_]+$/.test(reason) ? "Chưa đủ điều kiện áp dụng mã này" : reason;
	}
};

export const couponService = {
	
	getAvailableCoupons: async (): Promise<Coupon[]> => {
		const response = await api.get("/coupons/available");
		return response.data.data;
	},

	
	getSuggestedCoupons: async (data: CouponSuggestionsRequest): Promise<CouponSuggestion[]> => {
		const response = await api.post("/coupons/suggestions", data);
		return response.data.data;
	},

	
	validateCoupon: async (code: string, orderAmount: number): Promise<any> => {
		const response = await api.get(`/coupons/validate?code=${code}&orderAmount=${orderAmount}`);
		return response.data.data;
	},
};
