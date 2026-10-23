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
import { VALIDATION } from "../utils/validation/field.validation";
import { ApiException } from "../exception/ApiException";
import orderIdempotency from "../services/orderIdempotency.service";

const DUPLICATE_REQUEST_MESSAGE = "Yêu cầu đặt hàng trùng đang được xử lý. Vui lòng thử lại sau ít giây.";
const CONFLICT_MESSAGE = "Hệ thống đang bận xử lý đồng thời. Vui lòng thử lại sau ít giây.";

function extractIdempotencyKey(req: Request): string | null {
	const headerKey = req.headers["idempotency-key"];
	const raw = (Array.isArray(headerKey) ? headerKey[0] : headerKey) || (req.body as any)?.idempotencyKey;
	if (typeof raw !== "string") return null;
	const key = raw.trim();
	return key.length > 0 && key.length <= 200 ? key : null;
}

function isDeadlockError(error: any): boolean {
	const driverError = (error as any)?.driverError ?? error;
	if (driverError?.code === "ER_LOCK_DEADLOCK" || driverError?.code === "ER_LOCK_WAIT_TIMEOUT") return true;
	if (driverError?.errno === 1213 || driverError?.errno === 1205) return true;
	return /deadlock|lock wait timeout/i.test(String((error as any)?.message || ""));
}

/**
 * Dịch lỗi tạo đơn ra response sạch (A16): message của ApiException là
 * message đã kiểm duyệt nên giữ nguyên; lỗi DB thô (deadlock / lock wait
 * timeout của MySQL) TUYỆT ĐỐI không lộ nguyên văn ra client — dịch
 * thành 409 + message sạch; lỗi lạ còn lại trả 500 chung chung, chi
 * tiết chỉ nằm ở log server.
 */
function sendOrderCreateError(res: Response, error: any, fallbackMessage: string) {
	if (error instanceof ApiException) {
		return res
			.status(error.statusCode)
			.json(ApiResponse.error(error.message, error.statusCode, error.errorCode));
	}
	if (isDeadlockError(error)) {
		console.error("Order create hit DB deadlock/lock timeout:", error);
		return res.status(409).json(ApiResponse.error(CONFLICT_MESSAGE, 409, "ORDER_PROCESSING_CONFLICT"));
	}
	console.error("Order create error:", error);
	return res.status(500).json(ApiResponse.error(fallbackMessage, 500, "INTERNAL_ERROR"));
}

/**
 * Mở đầu một lần thực thi idempotent: nếu (userId, key) đã có response
 * lưu sẵn thì phát lại ngay (handled=true); nếu request trùng đang chạy
 * thì chờ kết quả của nó, quá hạn trả 409 sạch (handled=true); nếu giữ
 * được lock thì caller thực thi tiếp và phải storeResult/releaseLock.
 */
async function beginIdempotentExecution(
	req: Request,
	res: Response,
	userId: string,
): Promise<{ key: string | null; handled: boolean }> {
	const key = extractIdempotencyKey(req);
	if (!key) return { key: null, handled: false };

	const stored = await orderIdempotency.getStoredResult(userId, key);
	if (stored) {
		res.status(stored.status).json(stored.body);
		return { key, handled: true };
	}

	const acquired = await orderIdempotency.tryAcquireLock(userId, key);
	if (!acquired) {
		const waited = await orderIdempotency.waitForResult(userId, key);
		if (waited) {
			res.status(waited.status).json(waited.body);
			return { key, handled: true };
		}
		res.status(409).json(ApiResponse.error(DUPLICATE_REQUEST_MESSAGE, 409, "DUPLICATE_ORDER_REQUEST"));
		return { key, handled: true };
	}

	return { key, handled: false };
}

const orderService = new OrderService();

export const createOrder = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;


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

	if (!shippingAddress || !shippingWard || !shippingCity || !shippingPhone || !customerName) {
		return res.status(400).json(ApiResponse.error("All shipping information is required"));
	}

	try {
		VALIDATION.isPhoneNumberValid(shippingPhone);
	} catch {
		return res.status(400).json(ApiResponse.error("Số điện thoại giao hàng không đúng định dạng"));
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


	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const result = await orderService.getUserOrders(
		userId,
		status as OrderStatus,
		parseInt(page as string),
		parseInt(limit as string),
	);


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

export const getAllOrders = async (req: Request, res: Response) => {
	const { status, page = 1, limit = 20 } = req.query;

	const result = await orderService.getUserOrders(
		undefined,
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
	const order = await orderService.getOrderById(orderId);

	return res.json(ApiResponse.success(order, "Order retrieved successfully"));
};

export const buyNow = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;


	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const { productId, quantity, paymentMethod, notes, couponCode } = req.body;

	if (!productId || !quantity || !paymentMethod) {
		return res.status(400).json(ApiResponse.error("productId, quantity và paymentMethod là required"));
	}

	if (quantity <= 0) {
		return res.status(400).json(ApiResponse.error("Quantity phải > 0"));
	}

	if (!Object.values(PaymentMethod).includes(paymentMethod)) {
		return res.status(400).json(ApiResponse.error("Invalid payment method"));
	}

	const idem = await beginIdempotentExecution(req, res, userId);
	if (idem.handled) return;

	const userLock = await orderIdempotency.acquireUserOrderLock(userId);
	if (!userLock) {
		if (idem.key) await orderIdempotency.releaseLock(userId, idem.key);
		return res.status(409).json(ApiResponse.error(CONFLICT_MESSAGE, 409, "ORDER_PROCESSING_CONFLICT"));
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

		const body = ApiResponse.success(result, successMessage);
		if (idem.key) await orderIdempotency.storeResult(userId, idem.key, 201, body);
		await orderIdempotency.releaseUserOrderLock(userId, userLock);
		return res.status(201).json(body);
	} catch (error: any) {
		await orderIdempotency.releaseUserOrderLock(userId, userLock);
		if (idem.key) await orderIdempotency.releaseLock(userId, idem.key);

		if (error?.message?.includes("địa chỉ giao hàng mặc định")) {
			return res.status(400).json(ApiResponse.error(error.message));
		}

		return sendOrderCreateError(res, error, "Failed to create buy now order");
	}
};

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

	if (!cartItemIds || !Array.isArray(cartItemIds) || cartItemIds.length === 0) {
		return res.status(400).json(ApiResponse.error("Cart item IDs are required"));
	}

	if (!shippingAddress || !shippingWard || !shippingCity || !shippingPhone || !customerName) {
		return res.status(400).json(ApiResponse.error("All shipping information is required"));
	}

	try {
		VALIDATION.isPhoneNumberValid(shippingPhone);
	} catch {
		return res.status(400).json(ApiResponse.error("Số điện thoại giao hàng không đúng định dạng"));
	}

	if (!Object.values(PaymentMethod).includes(paymentMethod)) {
		return res.status(400).json(ApiResponse.error("Invalid payment method"));
	}

	const idem = await beginIdempotentExecution(req, res, userId);
	if (idem.handled) return;

	const userLock = await orderIdempotency.acquireUserOrderLock(userId);
	if (!userLock) {
		if (idem.key) await orderIdempotency.releaseLock(userId, idem.key);
		return res.status(409).json(ApiResponse.error(CONFLICT_MESSAGE, 409, "ORDER_PROCESSING_CONFLICT"));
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

		const body = ApiResponse.success(result, successMessage);
		if (idem.key) await orderIdempotency.storeResult(userId, idem.key, 201, body);
		await orderIdempotency.releaseUserOrderLock(userId, userLock);
		return res.status(201).json(body);
	} catch (error: any) {
		await orderIdempotency.releaseUserOrderLock(userId, userLock);
		if (idem.key) await orderIdempotency.releaseLock(userId, idem.key);
		return sendOrderCreateError(res, error, "Failed to create order");
	}
};

export const adminCancelOrder = async (req: Request, res: Response) => {
	const { orderId } = req.params;
	const { reason } = req.body;

	if (!reason) {
		return res.status(400).json(ApiResponse.error("Cancel reason is required"));
	}

	const result = await orderService.adminCancelOrder(orderId, reason);

	return res.json(ApiResponse.success(result, "Order cancelled by admin successfully"));
};
