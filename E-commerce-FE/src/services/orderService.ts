import api from "./api";
import { Order } from "../types";

interface BuyNowOrderData {
	productId: string;
	quantity: number;
	paymentMethod: "MOMO" | "COD";
	notes: string;
	couponCode?: string; // Optional coupon code
}

interface BuyNowOrderResponse {
	success: boolean;
	message: string;
	statusCode: number;
	data: {
		order: {
			id: string;
			orderNumber: string;
			status: string;
			paymentMethod: string;
			paymentStatus: string;
			paymentTransactionId: string | null;
			subtotalAmount: number;
			shippingFee: number;
			taxAmount: number;
			discountAmount: number;
			totalAmount: number;
			totalItems: number;
			shippingAddress: string;
			shippingWard: string;
			shippingDistrict: string;
			shippingCity: string;
			shippingPhone: string;
			customerName: string;
			notes: string;
		};
		product: {
			id: string;
			name: string;
			slug: string;
			thumbnailImage: string | null;
		};
		paymentMethod: string;
		paymentUrl?: string;
	};
}

export const orderService = {
	// Existing method
	createOrder: async (orderData: {
		shippingAddress: string;
		shippingWard: string;
		shippingDistrict: string;
		shippingCity: string;
		shippingPhone: string;
		customerName: string;
		paymentMethod: "MOMO" | "COD";
	}): Promise<{ order: Order; paymentUrl?: string }> => {
		const response = await api.post("/orders", orderData);
		return response.data.data;
	},

	buyNow: async (orderData: BuyNowOrderData): Promise<BuyNowOrderResponse> => {
		const response = await api.post("/orders/buy-now", orderData);
		return response.data;
	},

	createOrderFromSelectedItems: async (orderData: {
		cartItemIds: string[];
		shippingAddress: string;
		shippingWard: string;
		shippingDistrict: string;
		shippingCity: string;
		shippingPhone: string;
		customerName: string;
		paymentMethod: "COD" | "MOMO";
		couponCode?: string;
	}): Promise<{ order: Order; paymentUrl?: string }> => {
		const response = await api.post("/orders/from-selected-items", orderData);
		return response.data.data;
	},

	getMyOrders: async (params?: { page?: number; limit?: number }): Promise<{ orders: Order[]; pagination: any }> => {
		const response = await api.get("/orders/my-orders", { params });
		return response.data.data;
	},

	getOrderById: async (id: string): Promise<Order> => {
		const response = await api.get(`/orders/${id}`);
		return response.data.data;
	},

	getOrderByNumber: async (orderNumber: string): Promise<Order> => {
		const response = await api.get(`/orders/number/${orderNumber}`);
		return response.data.data;
	},

	cancelOrder: async (id: string, reason?: string): Promise<Order> => {
		const response = await api.put(`/orders/${id}/cancel`, { reason });
		return response.data.data;
	},

	resendOrderEmail: async (orderNumber: string): Promise<void> => {
		await api.post(`/orders/${orderNumber}/resend-email`);
	},

	// Admin methods
	getAllOrders: async (params?: {
		page?: number;
		limit?: number;
		status?: string;
		userId?: string;
	}): Promise<{ orders: Order[]; pagination: any }> => {
		const response = await api.get("/orders/admin/all", { params });
		return response.data.data;
	},

	updateOrderStatus: async (id: string, status: string): Promise<Order> => {
		const response = await api.put(`/orders/admin/${id}/status`, { status });
		return response.data.data;
	},

	updatePaymentStatus: async (id: string, paymentStatus: string): Promise<Order> => {
		const response = await api.put(`/orders/admin/${id}/payment-status`, { paymentStatus });
		return response.data.data;
	},

	getAdminOrderById: async (id: string): Promise<Order> => {
		const response = await api.get(`/orders/admin/${id}`);
		return response.data.data;
	},

	adminCancelOrder: async (id: string, reason: string): Promise<Order> => {
		const response = await api.put(`/orders/admin/${id}/cancel`, { reason });
		return response.data.data;
	},
};
