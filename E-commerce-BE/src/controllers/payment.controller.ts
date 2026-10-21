import { Request, Response } from "express";
import { OrderService } from "../services/order.service";
import { PaymentService } from "../services/payment.service";
import ApiResponse from "../dto/res/api.response";

const orderService = new OrderService();
const paymentService = new PaymentService();

export const momoCallback = async (req: Request, res: Response) => {
	try {
		console.log("MoMo Callback Data:", req.body);

		const result = await orderService.handleMoMoCallback(req.body);

		// Log payment result for debugging
		console.log("MoMo Payment Result:", {
			orderId: req.body.orderId,
			resultCode: req.body.resultCode,
			success: result.success,
		});

		return res.json(ApiResponse.success(result, result.message));
	} catch (error) {
		console.error("MoMo Callback Error:", error);
		return res.status(400).json(ApiResponse.error("Payment processing failed"));
	}
};

export const momoReturn = async (req: Request, res: Response) => {
	const { orderId, resultCode, transId, message } = req.query;

	try {
		console.log("🔄 MoMo Return URL:", { orderId, resultCode, transId });

		// Trigger callback to update order status (for mock mode)
		if (orderId) {
			try {
				const callbackData = {
					orderId: orderId as string,
					resultCode: parseInt(resultCode as string) || 0,
					message: (message as string) || (resultCode === "0" ? "Success" : "Failed"),
					transId: (transId as string) || `MOCK_${Date.now()}`,
					signature: "mock_signature",
				};

				await orderService.handleMoMoCallback(callbackData);
				console.log("✅ Order status updated via return URL");
			} catch (callbackError) {
				console.error("⚠️ Failed to update order status:", callbackError);
			}
		}

		// Redirect to frontend
		if (resultCode === "0") {
			return res.redirect(`${process.env.CLIENT_URL}/order-success?orderId=${orderId}&status=success`);
		} else {
			return res.redirect(`${process.env.CLIENT_URL}/order-failed?orderId=${orderId}&status=failed`);
		}
	} catch (error) {
		console.error("MoMo Return Error:", error);
		return res.redirect(`${process.env.CLIENT_URL}/order-failed?status=error`);
	}
};

export const checkPaymentStatus = async (req: Request, res: Response) => {
	const { orderNumber } = req.params;
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	try {
		const order = await orderService.getOrderByNumber(orderNumber, userId);

		const paymentStatus = {
			orderId: order.id,
			orderNumber: order.orderNumber,
			paymentStatus: order.paymentStatus,
			paymentMethod: order.paymentMethod,
			totalAmount: order.totalAmount,
			status: order.status,
		};

		return res.json(ApiResponse.success(paymentStatus, "Payment status retrieved"));
	} catch (error) {
		return res.status(404).json(ApiResponse.error("Order not found"));
	}
};

export const createPaymentRecord = async (req: Request, res: Response) => {
	const { orderNumber, method } = req.body;
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;

	try {
		const order = await orderService.getOrderByNumber(orderNumber, userId);
		const payment = await paymentService.createPaymentRecord(order.id, order.totalAmount, method);
		return res.status(201).json(ApiResponse.success(payment, "Payment created"));
	} catch (error) {
		return res.status(400).json(ApiResponse.error("Failed to create payment"));
	}
};

export const getPaymentByOrderNumber = async (req: Request, res: Response) => {
	const { orderNumber } = req.params;
	try {
		const payment = await paymentService.getPaymentByOrderNumber(orderNumber);
		return res.json(ApiResponse.success(payment, "Payment retrieved"));
	} catch (error) {
		return res.status(404).json(ApiResponse.error("Payment not found"));
	}
};

export const createMoMoPaymentUrl = async (req: Request, res: Response) => {
	try {
		const { orderNumber } = req.body;
		const userToken = (req as any).user;
		const userId = userToken?.userId || userToken?.id;

		if (!orderNumber) {
			return res.status(400).json(ApiResponse.error("Order number is required"));
		}

		// Get order and create payment URL
		const result = await orderService.createMoMoPaymentForOrder(orderNumber, userId);

		return res.json(ApiResponse.success(result, "MoMo payment URL created successfully"));
	} catch (error) {
		console.error("Create MoMo Payment URL Error:", error);
		return res.status(400).json(ApiResponse.error(`Payment URL creation failed: ${error.message}`));
	}
};

// Confirm payment từ MoMo return URL parameters
export const confirmPaymentFromReturn = async (req: Request, res: Response) => {
	try {
		const { orderNumber, resultCode } = req.query;
		const userToken = (req as any).user;
		const userId = userToken?.userId || userToken?.id;

		console.log("🔄 Confirming payment from return URL:", { orderNumber, resultCode, userId });

		if (!orderNumber || !resultCode) {
			return res.status(400).json(ApiResponse.error("Order number and result code are required"));
		}

		const result = await orderService.confirmPaymentFromReturn(
			orderNumber as string,
			resultCode as string,
			userId,
		);

		return res.json(ApiResponse.success(result, result.message));
	} catch (error) {
		console.error("Confirm Payment From Return Error:", error);
		return res.status(400).json(ApiResponse.error(`Payment confirmation failed: ${error.message}`));
	}
};

// ====== ADMIN ENDPOINTS ======

export const getAllPayments = async (req: Request, res: Response) => {
	const { page = 1, limit = 20, status, method, startDate, endDate } = req.query;

	try {
		const payments = await paymentService.getAllPayments({
			page: parseInt(page as string),
			limit: parseInt(limit as string),
			status: status as string,
			method: method as string,
			startDate: startDate ? new Date(startDate as string) : undefined,
			endDate: endDate ? new Date(endDate as string) : undefined,
		});

		return res.json(ApiResponse.success(payments, "Payments retrieved successfully"));
	} catch (error) {
		console.error("Get All Payments Error:", error);
		return res.status(500).json(ApiResponse.error("Failed to retrieve payments"));
	}
};

export const getPaymentById = async (req: Request, res: Response) => {
	const { id } = req.params;

	try {
		const payment = await paymentService.getPaymentById(id);

		return res.json(ApiResponse.success(payment, "Payment retrieved successfully"));
	} catch (error) {
		console.error("Get Payment Error:", error);
		return res.status(404).json(ApiResponse.error("Payment not found"));
	}
};

export const updatePaymentStatus = async (req: Request, res: Response) => {
	const { id } = req.params;
	const { status } = req.body;

	try {
		if (!status) {
			return res.status(400).json(ApiResponse.error("Status is required"));
		}

		const payment = await paymentService.updatePaymentStatus(id, status);

		return res.json(ApiResponse.success(payment, "Payment status updated successfully"));
	} catch (error) {
		console.error("Update Payment Status Error:", error);
		return res.status(400).json(ApiResponse.error("Failed to update payment status"));
	}
};

// Manual trigger callback for testing
export const manualMomoCallback = async (req: Request, res: Response) => {
	const { orderNumber } = req.params;

	try {
		console.log("🔧 Manual MoMo callback triggered for:", orderNumber);

		const callbackData = {
			orderId: orderNumber,
			resultCode: 0,
			message: "Success (Manual)",
			transId: `MANUAL_${Date.now()}`,
			signature: "mock_signature",
		};

		const result = await orderService.handleMoMoCallback(callbackData);

		return res.json(ApiResponse.success(result, "Manual callback executed"));
	} catch (error: any) {
		console.error("Manual Callback Error:", error);
		return res.status(400).json(ApiResponse.error(error.message || "Manual callback failed"));
	}
};

export const getPaymentStatistics = async (req: Request, res: Response) => {
	const { startDate, endDate } = req.query;

	try {
		const stats = await paymentService.getPaymentStatistics(
			startDate ? new Date(startDate as string) : undefined,
			endDate ? new Date(endDate as string) : undefined,
		);

		return res.json(ApiResponse.success(stats, "Payment statistics retrieved successfully"));
	} catch (error) {
		console.error("Get Payment Statistics Error:", error);
		return res.status(500).json(ApiResponse.error("Failed to retrieve payment statistics"));
	}
};
