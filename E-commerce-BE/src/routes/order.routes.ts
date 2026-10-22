import { Router } from "express";
import * as orderController from "../controllers/order.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";
import { stepupGate } from "../middleware/stepupGate";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

// Customer routes (require authentication AND active status)
router.use(authMiddleware);
router.use(checkUserActiveStatus);

/**
 * @swagger
 * /orders/buy-now:
 *   post:
 *     summary: Mua ngay sản phẩm (giống Shopee) - tự động lấy địa chỉ mặc định
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - productId
 *               - quantity
 *               - paymentMethod
 *             properties:
 *               productId:
 *                 type: string
 *                 format: uuid
 *                 description: ID sản phẩm muốn mua
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 example: 1
 *                 description: Số lượng
 *               paymentMethod:
 *                 type: string
 *                 enum: [COD, MOMO, BANK_TRANSFER]
 *                 example: MOMO
 *               notes:
 *                 type: string
 *                 description: Ghi chú (optional)
 *               couponCode:
 *                 type: string
 *                 description: Mã giảm giá (optional)
 *           example:
 *             productId: "123e4567-e89b-12d3-a456-426614174000"
 *             quantity: 1
 *             paymentMethod: "MOMO"
 *             notes: "Giao hàng buổi sáng"
 *             couponCode: "DISCOUNT10"
 *     responses:
 *       201:
 *         description: Mua ngay thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Mua ngay thành công!"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *                     paymentUrl:
 *                       type: string
 *                       nullable: true
 *                     message:
 *                       type: string
 *       400:
 *         description: Lỗi - Thiếu địa chỉ mặc định hoặc dữ liệu không hợp lệ
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "Bạn chưa có địa chỉ giao hàng mặc định. Vui lòng thêm địa chỉ tại /api/users/addresses"
 *       401:
 *         description: Chưa đăng nhập
 */
router.post("/buy-now", stepupGate, asyncHandler(orderController.buyNow)); // YC4: cong step-up (S9)

/**
 * @swagger
 * /orders/from-selected-items:
 *   post:
 *     summary: Đặt đơn từ các sản phẩm được chọn trong giỏ hàng
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - cartItemIds
 *               - shippingAddress
 *               - shippingWard
 *               - shippingDistrict
 *               - shippingCity
 *               - shippingPhone
 *               - customerName
 *               - paymentMethod
 *             properties:
 *               cartItemIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uuid
 *                 description: IDs của các cart items được chọn
 *               shippingAddress:
 *                 type: string
 *               shippingWard:
 *                 type: string
 *               shippingDistrict:
 *                 type: string
 *               shippingCity:
 *                 type: string
 *               shippingPhone:
 *                 type: string
 *               customerName:
 *                 type: string
 *               customerEmail:
 *                 type: string
 *               paymentMethod:
 *                 type: string
 *                 enum: [COD, MOMO, BANK_TRANSFER]
 *               notes:
 *                 type: string
 *               couponCode:
 *                 type: string
 *           example:
 *             cartItemIds: ["uuid-1", "uuid-2"]
 *             shippingAddress: "123 Đường ABC"
 *             shippingWard: "Phường 1"
 *             shippingDistrict: "Quận 1"
 *             shippingCity: "TP.HCM"
 *             shippingPhone: "0901234567"
 *             customerName: "Nguyễn Văn A"
 *             paymentMethod: "COD"
 *     responses:
 *       201:
 *         description: Đặt hàng thành công
 *       400:
 *         description: Lỗi validation
 */
router.post("/from-selected-items", stepupGate, asyncHandler(orderController.createOrderFromSelectedItems)); // YC4: cong step-up (S9)

/**
 * @swagger
 * /orders/my-orders:
 *   get:
 *     summary: Lấy danh sách đơn hàng của tôi
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED]
 *         description: Lọc theo trạng thái đơn hàng
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Số trang
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Số lượng đơn hàng mỗi trang
 *     responses:
 *       200:
 *         description: Danh sách đơn hàng thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Orders retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     orders:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Order'
 *                     total:
 *                       type: integer
 *                       example: 25
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 10
 *                     totalPages:
 *                       type: integer
 *                       example: 3
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Tài khoản không hoạt động
 */
router.get("/my-orders", asyncHandler(orderController.getMyOrders));

/**
 * @swagger
 * /orders/{orderId}:
 *   get:
 *     summary: Lấy chi tiết đơn hàng theo ID
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID của đơn hàng
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Lấy chi tiết đơn hàng thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Order retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *       400:
 *         description: ID đơn hàng không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Tài khoản không hoạt động
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.get("/:orderId", asyncHandler(orderController.getOrderById));

/**
 * @swagger
 * /orders/number/{orderNumber}:
 *   get:
 *     summary: Lấy chi tiết đơn hàng theo mã đơn
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: Mã số đơn hàng (ORD-XXXXXX)
 *         example: "ORD-202501120001"
 *     responses:
 *       200:
 *         description: Lấy chi tiết đơn hàng thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Order retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *       400:
 *         description: Mã đơn hàng không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Tài khoản không hoạt động
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.get("/number/:orderNumber", asyncHandler(orderController.getOrderByNumber));

/**
 * @swagger
 * /orders/{orderId}/cancel:
 *   put:
 *     summary: Hủy đơn hàng
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID của đơn hàng cần hủy
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 description: Lý do hủy đơn hàng (tùy chọn)
 *                 example: "Không còn muốn mua"
 *     responses:
 *       200:
 *         description: Hủy đơn hàng thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Order cancelled successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *                     cancelledAt:
 *                       type: string
 *                       format: date-time
 *                     cancelReason:
 *                       type: string
 *       400:
 *         description: Không thể hủy đơn hàng ở trạng thái hiện tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Tài khoản không hoạt động
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.put("/:orderId/cancel", asyncHandler(orderController.cancelOrder));

/**
 * @swagger
 * /orders/:orderId/shipping-address:
 *   put:
 *     summary: Cập nhật địa chỉ giao hàng
 *     description: Chỉ được cập nhật khi đơn hàng ở trạng thái PENDING hoặc CONFIRMED
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - shippingAddress
 *               - shippingWard
 *               - shippingDistrict
 *               - shippingCity
 *               - shippingPhone
 *               - customerName
 *             properties:
 *               shippingAddress:
 *                 type: string
 *               shippingWard:
 *                 type: string
 *               shippingDistrict:
 *                 type: string
 *               shippingCity:
 *                 type: string
 *               shippingPhone:
 *                 type: string
 *               customerName:
 *                 type: string
 *               customerEmail:
 *                 type: string
 *     responses:
 *       200:
 *         description: Cập nhật địa chỉ thành công
 *       400:
 *         description: Không thể cập nhật địa chỉ (đơn hàng đã xử lý)
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.put("/:orderId/shipping-address", asyncHandler(orderController.updateShippingAddress));

// Admin routes (these would need additional role checking middleware)
/**
 * @swagger
 * /orders/admin/all:
 *   get:
 *     summary: "ADMIN - Lấy tất cả đơn hàng"
 *     tags: [Orders - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED]
 *         description: Lọc theo trạng thái
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo mã đơn hoặc tên khách hàng
 *     responses:
 *       200:
 *         description: Danh sách tất cả đơn hàng
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     orders:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Order'
 *                     pagination:
 *                       type: object
 *       403:
 *         description: Không có quyền truy cập Admin
 */
router.get("/admin/all", authMiddleware, adminMiddleware, asyncHandler(orderController.getAllOrders));

/**
 * @swagger
 * /orders/admin/{orderId}/status:
 *   put:
 *     summary: "ADMIN - Cập nhật trạng thái đơn hàng"
 *     tags: [Orders - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED]
 *                 example: "CONFIRMED"
 *               notes:
 *                 type: string
 *                 description: Ghi chú thay đổi trạng thái
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thành công
 *       403:
 *         description: Không có quyền truy cập Admin
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.put("/admin/:orderId/status", authMiddleware, adminMiddleware, asyncHandler(orderController.updateOrderStatus));

/**
 * @swagger
 * /orders/admin/{orderId}/payment-status:
 *   put:
 *     summary: "ADMIN - Cập nhật trạng thái thanh toán"
 *     tags: [Orders - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               paymentStatus:
 *                 type: string
 *                 enum: [pending, completed, failed, refunded, cancelled]
 *                 example: "completed"
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thanh toán thành công
 *       403:
 *         description: Không có quyền truy cập Admin
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.put(
	"/admin/:orderId/payment-status",
	authMiddleware,
	adminMiddleware,
	asyncHandler(orderController.updatePaymentStatus),
);

/**
 * @swagger
 * /orders/admin/{orderId}:
 *   get:
 *     summary: "ADMIN - Lấy chi tiết đơn hàng với thông tin đầy đủ"
 *     tags: [Orders - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Chi tiết đơn hàng đầy đủ
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *                     customer:
 *                       type: object
 *                       description: Thông tin khách hàng
 *       403:
 *         description: Không có quyền truy cập Admin
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.get("/admin/:orderId", authMiddleware, adminMiddleware, asyncHandler(orderController.getOrderByIdAdmin));

/**
 * @swagger
 * /orders/{orderNumber}/resend-email:
 *   post:
 *     summary: Gửi lại email xác nhận đơn hàng
 *     tags: [Orders]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: Mã số đơn hàng
 *         example: "ORD20241112001"
 *     responses:
 *       200:
 *         description: Gửi email thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Order confirmation email resent successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     success:
 *                       type: boolean
 *                     message:
 *                       type: string
 *       404:
 *         description: Không tìm thấy đơn hàng
 *       500:
 *         description: Lỗi gửi email
 */
router.post("/:orderNumber/resend-email", asyncHandler(orderController.resendOrderEmail));

/**
 * @swagger
 * /orders/admin/{orderId}/cancel:
 *   put:
 *     summary: "ADMIN - Hủy đơn hàng"
 *     tags: [Orders - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reason
 *             properties:
 *               reason:
 *                 type: string
 *                 description: Lý do hủy đơn
 *                 example: "Hết hàng trong kho"
 *     responses:
 *       200:
 *         description: Hủy đơn thành công
 *       400:
 *         description: Không thể hủy đơn (đã giao hàng hoặc đã hủy)
 *       403:
 *         description: Không có quyền truy cập Admin
 *       404:
 *         description: Không tìm thấy đơn hàng
 */
router.put("/admin/:orderId/cancel", authMiddleware, adminMiddleware, asyncHandler(orderController.adminCancelOrder));

export default router;
