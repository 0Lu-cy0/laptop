import { Router } from "express";
import * as notificationController from "../controllers/notification.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";

const router = Router();

// Apply auth middleware for all routes
router.use(authMiddleware);

// CLIENT ROUTES (require active user status)
router.use(checkUserActiveStatus);

/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: Lấy danh sách notifications của tôi
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Trang hiện tại
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Số lượng notifications mỗi trang
 *       - in: query
 *         name: unreadOnly
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Chỉ lấy notifications chưa đọc
 *     responses:
 *       200:
 *         description: Lấy notifications thành công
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
 *                     notifications:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Notification'
 *                     pagination:
 *                       type: object
 *                     unreadCount:
 *                       type: number
 *       401:
 *         description: Chưa đăng nhập
 */
router.get("/", notificationController.getMyNotifications);

/**
 * @swagger
 * /notifications/{notificationId}/read:
 *   put:
 *     summary: Đánh dấu notification đã đọc
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: notificationId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của notification
 *     responses:
 *       200:
 *         description: Đánh dấu thành công
 *       404:
 *         description: Không tìm thấy notification
 */
router.put("/:notificationId/read", notificationController.markNotificationAsRead);

/**
 * @swagger
 * /notifications/mark-all-read:
 *   put:
 *     summary: Đánh dấu tất cả notifications đã đọc
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Đánh dấu tất cả thành công
 */
router.put("/mark-all-read", notificationController.markAllNotificationsAsRead);

/**
 * @swagger
 * /notifications/{notificationId}:
 *   delete:
 *     summary: Xóa notification
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: notificationId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của notification
 *     responses:
 *       200:
 *         description: Xóa thành công
 *       404:
 *         description: Không tìm thấy notification
 */
router.delete("/:notificationId", notificationController.deleteNotification);

/**
 * @swagger
 * /notifications/delete-all-read:
 *   delete:
 *     summary: Xóa tất cả notifications đã đọc
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Xóa tất cả notifications đã đọc thành công
 */
router.delete("/delete-all-read", notificationController.deleteAllReadNotifications);

/**
 * @swagger
 * /notifications/stats:
 *   get:
 *     summary: Lấy thống kê notifications của tôi
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Lấy thống kê thành công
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
 *                     totalNotifications:
 *                       type: number
 *                     unreadCount:
 *                       type: number
 *                     readCount:
 *                       type: number
 *                     byType:
 *                       type: object
 *                     byPriority:
 *                       type: object
 */
router.get("/stats", notificationController.getMyNotificationStats);

// ADMIN ROUTES (remove user status check, add admin middleware)
router.use((req, res, next) => {
	// Remove the checkUserActiveStatus middleware for admin routes
	next();
});

/**
 * @swagger
 * /notifications/admin:
 *   post:
 *     summary: Tạo notification mới (Admin)
 *     tags: [Notifications - Admin]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - message
 *             properties:
 *               title:
 *                 type: string
 *                 description: Tiêu đề notification
 *               message:
 *                 type: string
 *                 description: Nội dung notification
 *               type:
 *                 type: string
 *                 enum: [ORDER_CREATED, ORDER_CONFIRMED, ORDER_SHIPPED, ORDER_DELIVERED, ORDER_CANCELLED, PAYMENT_SUCCESS, PAYMENT_FAILED, PROMOTION, SYSTEM, WELCOME]
 *               priority:
 *                 type: string
 *                 enum: [LOW, NORMAL, HIGH, URGENT]
 *               userId:
 *                 type: string
 *                 description: ID của user nhận notification
 *               isGlobal:
 *                 type: boolean
 *                 description: Notification toàn cục
 *               actionUrl:
 *                 type: string
 *                 description: URL để redirect khi click
 *               imageUrl:
 *                 type: string
 *                 description: URL hình ảnh
 *               data:
 *                 type: object
 *                 description: Dữ liệu bổ sung
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *                 description: Thời gian hết hạn
 *     responses:
 *       201:
 *         description: Tạo notification thành công
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       403:
 *         description: Không có quyền Admin
 */
router.post("/admin", adminMiddleware, notificationController.createNotification);

/**
 * @swagger
 * /notifications/admin/bulk-send:
 *   post:
 *     summary: Gửi notification cho nhiều users (Admin)
 *     tags: [Notifications - Admin]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - message
 *             properties:
 *               title:
 *                 type: string
 *               message:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [ORDER_CREATED, ORDER_CONFIRMED, ORDER_SHIPPED, ORDER_DELIVERED, ORDER_CANCELLED, PAYMENT_SUCCESS, PAYMENT_FAILED, PROMOTION, SYSTEM, WELCOME]
 *               priority:
 *                 type: string
 *                 enum: [LOW, NORMAL, HIGH, URGENT]
 *               userIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Danh sách User IDs, để trống = gửi cho tất cả
 *               actionUrl:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *               data:
 *                 type: object
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Gửi bulk notification thành công
 *       403:
 *         description: Không có quyền Admin
 */
router.post("/admin/bulk-send", adminMiddleware, notificationController.sendBulkNotification);

/**
 * @swagger
 * /notifications/admin/all:
 *   get:
 *     summary: Lấy tất cả notifications (Admin)
 *     tags: [Notifications - Admin]
 *     security:
 *       - cookieAuth: []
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
 *           default: 50
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Lọc theo type
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *         description: Lọc theo priority
 *       - in: query
 *         name: isRead
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái đọc
 *     responses:
 *       200:
 *         description: Lấy tất cả notifications thành công
 *       403:
 *         description: Không có quyền Admin
 */
router.get("/admin/all", adminMiddleware, notificationController.getAllNotifications);

/**
 * @swagger
 * /notifications/admin/{notificationId}:
 *   put:
 *     summary: Cập nhật notification (Admin)
 *     tags: [Notifications - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: notificationId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               message:
 *                 type: string
 *               type:
 *                 type: string
 *               priority:
 *                 type: string
 *               isRead:
 *                 type: boolean
 *               isActive:
 *                 type: boolean
 *               actionUrl:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *               data:
 *                 type: object
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Cập nhật notification thành công
 *       404:
 *         description: Không tìm thấy notification
 *       403:
 *         description: Không có quyền Admin
 */
router.put("/admin/:notificationId", adminMiddleware, notificationController.updateNotification);

/**
 * @swagger
 * /notifications/admin/{notificationId}:
 *   delete:
 *     summary: Xóa notification (Admin)
 *     tags: [Notifications - Admin]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: notificationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Xóa notification thành công
 *       404:
 *         description: Không tìm thấy notification
 *       403:
 *         description: Không có quyền Admin
 */
router.delete("/admin/:notificationId", adminMiddleware, notificationController.deleteNotificationAdmin);

export default router;
