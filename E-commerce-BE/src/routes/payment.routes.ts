import { Router } from "express";
import * as paymentController from "../controllers/payment.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";
import * as mockPaymentController from "../controllers/mock-payment.controller";
import asyncHandler from "../utils/asyncHandler";

const router = Router();


router.post("/", authMiddleware, asyncHandler(paymentController.createPaymentRecord));

router.get("/confirm-from-return", authMiddleware, asyncHandler(paymentController.confirmPaymentFromReturn));
router.get("/:orderNumber", authMiddleware, asyncHandler(paymentController.getPaymentByOrderNumber));

router.get("/status/:orderNumber", authMiddleware, asyncHandler(paymentController.checkPaymentStatus));

router.post("/momo/callback", asyncHandler(paymentController.momoCallback));

router.get("/momo/mock/:orderNumber", asyncHandler(mockPaymentController.getMockPaymentPage));

// Công cụ mock ép thanh toán thành công: chỉ tồn tại khi MOCK_MOMO_PAYMENT=true
// và yêu cầu đăng nhập admin.
if (process.env.MOCK_MOMO_PAYMENT === "true") {
	router.post(
		"/momo/manual-callback/:orderNumber",
		authMiddleware,
		adminMiddleware,
		asyncHandler(paymentController.manualMomoCallback),
	);
}

router.get("/momo/return", asyncHandler(paymentController.momoReturn));

router.post("/momo/create", authMiddleware, asyncHandler(paymentController.createMoMoPaymentUrl));


router.get("/admin/all", authMiddleware, asyncHandler(paymentController.getAllPayments));

router.get("/admin/statistics", authMiddleware, asyncHandler(paymentController.getPaymentStatistics));
router.get("/admin/:id", authMiddleware, asyncHandler(paymentController.getPaymentById));

router.put("/admin/:id", authMiddleware, asyncHandler(paymentController.updatePaymentStatus));


export default router;
