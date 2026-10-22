import { Router } from "express";
import * as userController from "../controllers/user.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadAvatar, handleUploadError } from "../middleware/upload.middleware";
import { stepupGate } from "../middleware/stepupGate";

const router = Router();

// Tất cả user routes đều cần authentication
router.use(authMiddleware);

/**
 * @swagger
 * /users/myprofile:
 *   get:
 *     summary: Lấy thông tin cá nhân
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Lấy thông tin thành công
 */
router.get("/myprofile", asyncHandler(userController.profile));

/**
 * @swagger
 * /users/update-profile:
 *   put:
 *     summary: Cập nhật thông tin cá nhân
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 description: Họ và tên
 *               phoneNumber:
 *                 type: string
 *                 description: Số điện thoại
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *                 description: Ngày sinh
 *               gender:
 *                 type: string
 *                 enum: [MALE, FEMALE, OTHER]
 *                 description: Giới tính
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: File ảnh avatar (tùy chọn)
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 */
router.put("/update-profile", uploadAvatar, handleUploadError, asyncHandler(userController.updateProfile));

/**
 * @swagger
 * /users/default-address:
 *   get:
 *     summary: Lấy địa chỉ mặc định
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Địa chỉ mặc định
 *       404:
 *         description: Chưa có địa chỉ mặc định
 */
router.get("/default-address", asyncHandler(userController.getDefaultAddress));

/**
 * @swagger
 * /users/change-password:
 *   put:
 *     summary: Đổi mật khẩu
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 description: Mật khẩu hiện tại
 *               newPassword:
 *                 type: string
 *                 description: Mật khẩu mới
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *       400:
 *         description: Mật khẩu hiện tại không đúng
 */
router.put("/change-password", stepupGate, asyncHandler(userController.changePassword)); // YC4: cong step-up (S9)

/**
 * @swagger
 * /users/addresses:
 *   get:
 *     summary: Lấy danh sách địa chỉ của user
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Danh sách địa chỉ
 */
router.get("/addresses", asyncHandler(userController.getAddresses));

/**
 * @swagger
 * /users/addresses:
 *   post:
 *     summary: Thêm địa chỉ mới
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fullName
 *               - phoneNumber
 *               - province
 *               - district
 *               - ward
 *               - street
 *             properties:
 *               fullName:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               province:
 *                 type: string
 *               district:
 *                 type: string
 *               ward:
 *                 type: string
 *               street:
 *                 type: string
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Thêm địa chỉ thành công
 */
router.post("/addresses", asyncHandler(userController.addAddress));

/**
 * @swagger
 * /users/addresses/{id}:
 *   put:
 *     summary: Cập nhật địa chỉ
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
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
 *             properties:
 *               fullName:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               province:
 *                 type: string
 *               district:
 *                 type: string
 *               ward:
 *                 type: string
 *               street:
 *                 type: string
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Cập nhật địa chỉ thành công
 */
router.put("/addresses/:id", asyncHandler(userController.updateAddress));

/**
 * @swagger
 * /users/addresses/{id}:
 *   delete:
 *     summary: Xóa địa chỉ
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Xóa địa chỉ thành công
 */
router.delete("/addresses/:id", asyncHandler(userController.deleteAddress));

// ✅ REMOVED - All 3 wishlist routes đã được xóa

// ✅ REMOVED - Order APIs đã được xóa vì trùng lặp với /api/orders
// - GET /users/orders -> USE /api/orders/my-orders
// - GET /users/orders/:orderNumber -> USE /api/orders/:orderId
// - PUT /users/orders/:orderNumber/cancel -> USE /api/orders/:orderId/cancel

/**
 * @swagger
 * /users/reviews:
 *   get:
 *     summary: Lấy danh sách đánh giá của user
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Danh sách đánh giá
 */
router.get("/reviews", asyncHandler(userController.getUserReviews));

/**
 * @swagger
 * /users/admin/getAllUsers:
 *   get:
 *     summary: Lấy danh sách người dùng (Admin only)
 *     tags: [Users]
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
 *           default: 10
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, user]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, blocked]
 *     responses:
 *       200:
 *         description: Lấy danh sách thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
router.get("/admin/getAllUsers", asyncHandler(userController.getAllUsers)); // Admin only

/**
 * @swagger
 * /users/admin/users/{id}/status:
 *   put:
 *     summary: Cập nhật trạng thái user (Admin only)
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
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
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive, blocked]
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thành công
 */
router.put("/admin/users/:id/status", asyncHandler(userController.updateUserStatus));

/**
 * @swagger
 * /users/avatar/history:
 *   get:
 *     summary: Lấy lịch sử avatar (3 ảnh gần nhất)
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Avatar history retrieved successfully
 */
router.get("/avatar/history", asyncHandler(userController.getAvatarHistory));

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Lấy thông tin người dùng theo ID
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Lấy thông tin thành công
 */
router.get("/:id", asyncHandler(userController.getUserById));

export const Users = router;
