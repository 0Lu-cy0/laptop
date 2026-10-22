import { Router } from "express";
import * as orderController from "../controllers/order.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";
import { stepupGate } from "../middleware/stepupGate";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

router.use(authMiddleware);
router.use(checkUserActiveStatus);

router.post("/buy-now", stepupGate, asyncHandler(orderController.buyNow));

router.post("/from-selected-items", stepupGate, asyncHandler(orderController.createOrderFromSelectedItems));

router.get("/my-orders", asyncHandler(orderController.getMyOrders));

router.get("/:orderId", asyncHandler(orderController.getOrderById));

router.get("/number/:orderNumber", asyncHandler(orderController.getOrderByNumber));

router.put("/:orderId/cancel", asyncHandler(orderController.cancelOrder));

router.put("/:orderId/shipping-address", asyncHandler(orderController.updateShippingAddress));

router.get("/admin/all", authMiddleware, adminMiddleware, asyncHandler(orderController.getAllOrders));

router.put("/admin/:orderId/status", authMiddleware, adminMiddleware, asyncHandler(orderController.updateOrderStatus));

router.put(
	"/admin/:orderId/payment-status",
	authMiddleware,
	adminMiddleware,
	asyncHandler(orderController.updatePaymentStatus),
);

router.get("/admin/:orderId", authMiddleware, adminMiddleware, asyncHandler(orderController.getOrderByIdAdmin));

router.post("/:orderNumber/resend-email", asyncHandler(orderController.resendOrderEmail));

router.put("/admin/:orderId/cancel", authMiddleware, adminMiddleware, asyncHandler(orderController.adminCancelOrder));

export default router;
