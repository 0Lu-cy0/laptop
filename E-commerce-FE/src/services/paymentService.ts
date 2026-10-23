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

	// A10 (hợp đồng FIX_B): sau khi quay về từ cổng thanh toán, FE xác nhận
	// kết quả bằng endpoint này thay vì tin `resultCode` trên URL. Response là
	// nguồn sự thật: { orderNumber, status, paymentStatus, message }.
	// Gọi lặp an toàn (idempotent cả hai nhánh thành công/thất bại).
	confirmFromReturn: async (
		orderNumber: string,
		resultCode: string | number,
	): Promise<{ orderNumber: string; status: string; paymentStatus: string; message: string }> => {
		const response = await api.get("/payment/confirm-from-return", {
			params: { orderNumber, resultCode },
		});
		return response.data.data;
	},
};
