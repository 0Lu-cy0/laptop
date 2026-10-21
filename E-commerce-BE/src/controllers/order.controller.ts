import { Request, Response } from "express";
import {
	OrderService,
	CreateOrderData,
	BuyNowOrderData,
	CreateOrderFromSelectedItemsData,
} from "../services/order.service";
import { PaymentMethod, OrderStatus } from "../entities/Order";
import { PaymentStatus } from "../common/PaymentStatus";
import ApiResponse from "../dto/res/api.response";

const orderService = new OrderService();

export const createOrder = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	console.log("🎯 Order Controller - Full user token:", userToken);
	console.log("🎯 Order Controller - userId extracted:", userId);

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const {
		shippingAddress,
		shippingWard,
		shippingDistrict,
		shippingCity,
		shippingPhone,
		customerName,
		customerEmail,
		paymentMethod,
		notes,
		couponCode,
	} = req.body;

	// Validation
	if (!shippingAddress || !shippingWard || !shippingDistrict || !shippingCity || !shippingPhone || !customerName) {
		return res.status(400).json(ApiResponse.error("All shipping information is required"));
	}

	if (!Object.values(PaymentMethod).includes(paymentMethod)) {
		return res.status(400).json(ApiResponse.error("Invalid payment method"));
	}

	const orderData: CreateOrderData = {
		shippingAddress,
		shippingWard,
		shippingDistrict,
		shippingCity,
		shippingPhone,
		customerName,
		customerEmail,
		paymentMethod,
		notes,
		couponCode,
	};

	const result = await orderService.createOrder(userId, orderData);

	const successMessage =
		paymentMethod === PaymentMethod.COD
			? "Đặt hàng thành công! Bạn sẽ thanh toán khi nhận hàng. Email xác nhận đã được gửi."
			: "Đặt hàng thành công! Vui lòng sử dụng API thanh toán để hoàn tất đơn hàng. Email xác nhận đã được gửi.";

	return res.status(201).json(ApiResponse.success(result, successMessage));
};

export const getMyOrders = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	const { status, page = 1, limit = 10 } = req.query;

	console.log("🔍 DEBUG getMyOrders:");
	console.log("- userId:", userId);
	console.log("- status:", status);
	console.log("- page:", page);
	console.log("- limit:", limit);

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const result = await orderService.getUserOrders(
		userId,
		status as OrderStatus,
		parseInt(page as string),
		parseInt(limit as string),
	);

	console.log("📊 Query result:", {
		ordersCount: result.orders.length,
		total: result.pagination.total,
		statuses: result.orders.map((o) => o.status),
	});

	return res.json(ApiResponse.success(result, "Orders retrieved successfully"));
};

export const getOrderById = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { orderId } = req.params;

	const order = await orderService.getOrderById(orderId, userId);

	return res.json(ApiResponse.success(order, "Order retrieved successfully"));
};

export const getOrderByNumber = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { orderNumber } = req.params;

	const order = await orderService.getOrderByNumber(orderNumber, userId);

	return res.json(ApiResponse.success(order, "Order retrieved successfully"));
};

export const cancelOrder = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { orderId } = req.params;
	const { reason } = req.body;

	const result = await orderService.cancelOrder(orderId, userId, reason);

	return res.json(ApiResponse.success(result, "Order cancelled successfully"));
};

export const updateShippingAddress = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { orderId } = req.params;
	const addressData = req.body;

	const result = await orderService.updateShippingAddress(orderId, userId, addressData);

	return res.json(ApiResponse.success(result, "Shipping address updated successfully"));
};

// Admin endpoints
export const getAllOrders = async (req: Request, res: Response) => {
	const { status, page = 1, limit = 20 } = req.query;

	const result = await orderService.getUserOrders(
		undefined, // No userId filter for admin
		status as OrderStatus,
		parseInt(page as string),
		parseInt(limit as string),
	);

	return res.json(ApiResponse.success(result, "All orders retrieved"));
};

export const updateOrderStatus = async (req: Request, res: Response) => {
	const { orderId } = req.params;
	const { status } = req.body;

	if (!Object.values(OrderStatus).includes(status)) {
		return res.status(400).json(ApiResponse.error("Invalid order status"));
	}

	const order = await orderService.updateOrderStatus(orderId, status);

	return res.json(ApiResponse.success(order, "Order status updated successfully"));
};

export const updatePaymentStatus = async (req: Request, res: Response) => {
	const { orderId } = req.params;
	const { paymentStatus } = req.body;

	if (!Object.values(PaymentStatus).includes(paymentStatus)) {
		return res.status(400).json(ApiResponse.error("Invalid payment status"));
	}

	const order = await orderService.updatePaymentStatus(orderId, paymentStatus);

	return res.json(ApiResponse.success(order, "Payment status updated successfully"));
};

export const getOrderByIdAdmin = async (req: Request, res: Response) => {
	const { orderId } = req.params;
	const order = await orderService.getOrderById(orderId); // No userId restriction for admin

	return res.json(ApiResponse.success(order, "Order retrieved successfully"));
};

// tạo order
export const buyNow = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	console.log("🛒 Buy Now - userId:", userId);

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const { productId, quantity, paymentMethod, notes, couponCode } = req.body;

	// Validation
	if (!productId || !quantity || !paymentMethod) {
		return res.status(400).json(ApiResponse.error("productId, quantity và paymentMethod là required"));
	}

	if (quantity <= 0) {
		return res.status(400).json(ApiResponse.error("Quantity phải > 0"));
	}

	if (!Object.values(PaymentMethod).includes(paymentMethod)) {
		return res.status(400).json(ApiResponse.error("Invalid payment method"));
	}

	try {
		const result = await orderService.buyNow(userId, {
			productId,
			quantity: parseInt(quantity),
			paymentMethod,
			notes,
			couponCode,
		});

		const successMessage =
			paymentMethod === PaymentMethod.COD
				? "Mua ngay thành công! Bạn sẽ thanh toán khi nhận hàng. Email xác nhận đã được gửi."
				: "Mua ngay thành công! Vui lòng sử dụng API thanh toán để hoàn tất. Email xác nhận đã được gửi.";

		return res.status(201).json(ApiResponse.success(result, successMessage));
	} catch (error: any) {
		console.error("Buy Now Error:", error);

		// Handle specific errors
		if (error.message.includes("địa chỉ giao hàng mặc định")) {
			return res.status(400).json(ApiResponse.error(error.message));
		}

		return res.status(400).json(ApiResponse.error(error.message || "Failed to create buy now order"));
	}
};

// Resend order confirmation email
export const resendOrderEmail = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	const { orderNumber } = req.params;

	if (!orderNumber) {
		return res.status(400).json(ApiResponse.error("Order number is required"));
	}

	try {
		const result = await orderService.resendOrderConfirmationEmail(orderNumber, userId);

		if (result.success) {
			return res.json(ApiResponse.success(result, result.message));
		} else {
			return res.status(500).json(ApiResponse.error(result.message));
		}
	} catch (error: any) {
		return res.status(error.status || 500).json(ApiResponse.error(error.message));
	}
};

// Đặt đơn từ các sản phẩm được chọn trong giỏ hàng
export const createOrderFromSelectedItems = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const {
		cartItemIds,
		shippingAddress,
		shippingWard,
		shippingDistrict,
		shippingCity,
		shippingPhone,
		customerName,
		customerEmail,
		paymentMethod,
		notes,
		couponCode,
	} = req.body;

	// Validation
	if (!cartItemIds || !Array.isArray(cartItemIds) || cartItemIds.length === 0) {
		return res.status(400).json(ApiResponse.error("Cart item IDs are required"));
	}

	if (!shippingAddress || !shippingWard || !shippingDistrict || !shippingCity || !shippingPhone || !customerName) {
		return res.status(400).json(ApiResponse.error("All shipping information is required"));
	}

	if (!Object.values(PaymentMethod).includes(paymentMethod)) {
		return res.status(400).json(ApiResponse.error("Invalid payment method"));
	}

	try {
		const orderData: CreateOrderFromSelectedItemsData = {
			cartItemIds,
			shippingAddress,
			shippingWard,
			shippingDistrict,
			shippingCity,
			shippingPhone,
			customerName,
			customerEmail,
			paymentMethod,
			notes,
			couponCode,
		};

		const result = await orderService.createOrderFromSelectedItems(userId, orderData);

		const successMessage =
			paymentMethod === PaymentMethod.COD
				? "Đặt hàng thành công từ các sản phẩm đã chọn! Bạn sẽ thanh toán khi nhận hàng."
				: "Đặt hàng thành công từ các sản phẩm đã chọn! Vui lòng sử dụng API thanh toán để hoàn tất.";

		return res.status(201).json(ApiResponse.success(result, successMessage));
	} catch (error: any) {
		return res.status(error.status || 400).json(ApiResponse.error(error.message || "Failed to create order"));
	}
};

// Admin cancel order
export const adminCancelOrder = async (req: Request, res: Response) => {
	const { orderId } = req.params;
	const { reason } = req.body;

	if (!reason) {
		return res.status(400).json(ApiResponse.error("Cancel reason is required"));
	}

	const result = await orderService.adminCancelOrder(orderId, reason);

	return res.json(ApiResponse.success(result, "Order cancelled by admin successfully"));
};
