import { Router } from "express";
import * as paymentController from "../controllers/payment.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Payment
 *     description: API thanh toán (MoMo + internal payment records)
 */

/**
 * @swagger
 * /payment:
 *   post:
 *     summary: Tạo record thanh toán và khởi tạo luồng thanh toán (client gọi trước khi redirect lên gateway)
 *     tags: [Payment]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePaymentRequest'
 *           example:
 *             orderNumber: "ORD20251109001"
 *             method: "MOMO"
 *             returnUrl: "https://client.app/payment-return"
 *             notifyUrl: "https://api.example.com/api/payment/momo/callback"
 *     responses:
 *       201:
 *         description: Payment record created and info to continue payment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaymentResponse'
 *       400:
 *         description: Invalid request or order not found
 */
router.post("/", authMiddleware, asyncHandler(paymentController.createPaymentRecord));

/**
 * @swagger
 * /payment/{orderNumber}:
 *   get:
 *     summary: Lấy thông tin thanh toán theo mã đơn
 *     tags: [Payment]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thông tin payment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Payment'
 *       404:
 *         description: Payment or order not found
 */
router.get("/:orderNumber", authMiddleware, asyncHandler(paymentController.getPaymentByOrderNumber));

/**
 * @swagger
 * /payment/status/{orderNumber}:
 *   get:
 *     summary: Kiểm tra trạng thái thanh toán của đơn hàng (user)
 *     tags: [Payment]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trạng thái thanh toán và thông tin order
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 orderId:
 *                   type: string
 *                 orderNumber:
 *                   type: string
 *                 paymentStatus:
 *                   type: string
 *                 paymentMethod:
 *                   type: string
 *                 totalAmount:
 *                   type: number
 *                 status:
 *                   type: string
 *       404:
 *         description: Order not found
 */
router.get("/status/:orderNumber", authMiddleware, asyncHandler(paymentController.checkPaymentStatus));

/**
 * @swagger
 * /payment/momo/callback:
 *   post:
 *     summary: MoMo IPN callback - MoMo sẽ gọi endpoint này sau khi thanh toán
 *     tags: [Payment]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MoMoCallbackRequest'
 *     responses:
 *       200:
 *         description: Callback processed
 *       400:
 *         description: Invalid signature / processing error
 */
router.post("/momo/callback", asyncHandler(paymentController.momoCallback)); // public endpoint called by MoMo

// Manual callback trigger for testing
router.post("/momo/manual-callback/:orderNumber", asyncHandler(paymentController.manualMomoCallback));

/**
 * @swagger
 * /payment/momo/return:
 *   get:
 *     summary: Return URL after MoMo payment (user is redirected here)
 *     tags: [Payment]
 *     parameters:
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: string
 *       - in: query
 *         name: resultCode
 *         schema:
 *           type: string
 *     responses:
 *       302:
 *         description: Redirect to frontend success/failure pages
 */
router.get("/momo/return", asyncHandler(paymentController.momoReturn)); // public redirect URL

/**
 * @swagger
 * /payment/momo/create:
 *   post:
 *     summary: Tạo MoMo payment URL cho order đã tồn tại
 *     tags: [Payment]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               orderNumber:
 *                 type: string
 *                 description: Mã số đơn hàng
 *                 example: "ORD20251109001"
 *             required:
 *               - orderNumber
 *     responses:
 *       200:
 *         description: MoMo payment URL created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.post("/momo/create", authMiddleware, asyncHandler(paymentController.createMoMoPaymentUrl));

/**
 * @swagger
 * /payment/confirm-from-return:
 *   get:
 *     summary: Confirm payment status from MoMo return URL parameters
 *     tags: [Payment]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: orderNumber
 *         required: true
 *         schema:
 *           type: string
 *         example: "ORD20251112008"
 *       - in: query
 *         name: resultCode
 *         required: true
 *         schema:
 *           type: string
 *         example: "0"
 *     responses:
 *       200:
 *         description: Payment status confirmed
 *       400:
 *         description: Missing parameters or confirmation failed
 */
router.get("/confirm-from-return", authMiddleware, asyncHandler(paymentController.confirmPaymentFromReturn));

/**
 * @swagger
 * /payment/admin/all:
 *   get:
 *     summary: Lấy danh sách tất cả thanh toán (Admin)
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, COMPLETED, FAILED, CANCELLED]
 *       - in: query
 *         name: method
 *         schema:
 *           type: string
 *           enum: [MOMO, BANK_TRANSFER, COD]
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Danh sách thanh toán
 *       401:
 *         description: Chưa đăng nhập hoặc không có quyền
 */
router.get("/admin/all", authMiddleware, asyncHandler(paymentController.getAllPayments));

/**
 * @swagger
 * /payment/admin/{id}:
 *   get:
 *     summary: Lấy thông tin thanh toán theo ID (Admin)
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thông tin thanh toán
 *       404:
 *         description: Payment not found
 */
router.get("/admin/:id", authMiddleware, asyncHandler(paymentController.getPaymentById));

/**
 * @swagger
 * /payment/admin/{id}:
 *   put:
 *     summary: Cập nhật trạng thái thanh toán (Admin)
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [PENDING, COMPLETED, FAILED, CANCELLED]
 *     responses:
 *       200:
 *         description: Thanh toán được cập nhật thành công
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       404:
 *         description: Payment not found
 */
router.put("/admin/:id", authMiddleware, asyncHandler(paymentController.updatePaymentStatus));

/**
 * @swagger
 * /payment/admin/statistics:
 *   get:
 *     summary: Lấy thống kê thanh toán (Admin)
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Thống kê thanh toán
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalPayments:
 *                   type: integer
 *                 totalAmount:
 *                   type: number
 *                 statusBreakdown:
 *                   type: array
 *                 methodBreakdown:
 *                   type: array
 */
router.get("/admin/statistics", authMiddleware, asyncHandler(paymentController.getPaymentStatistics));

export default router;
