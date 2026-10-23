import api from "./api";

export interface CreateMoMoPaymentUrlResponse {
	orderNumber: string;
	orderId: string;
	paymentUrl: string;
	amount: number;
	status: string;
	message: string;
}

export const paymentService = {
	// POST /api/payment/momo/create — tạo (lại) liên kết thanh toán MoMo cho
	// một đơn có sẵn. BE chỉ chấp nhận đơn ở trạng thái PENDING và thanh toán
	// bằng MoMo (order.service.ts — createMoMoPaymentForOrder); lỗi sẽ mang
	// message của BE để phía gọi hiển thị qua getApiErrorMessage.
	createMoMoPaymentUrl: async (orderNumber: string): Promise<CreateMoMoPaymentUrlResponse> => {
		const response = await api.post("/payment/momo/create", { orderNumber });
		return response.data.data;
	},
};
