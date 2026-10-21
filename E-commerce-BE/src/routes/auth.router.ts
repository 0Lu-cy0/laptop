import { Router } from "express";
import authController from "../controllers/auth.controller";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

/**
 * @swagger
 * /auth/v1/register:
 *   post:
 *     summary: Đăng ký tài khoản mới
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: Đăng ký thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Dữ liệu không hợp lệ
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/register", asyncHandler(authController.register));

/**
 * @swagger
 * /auth/v1/login:
 *   post:
 *     summary: Đăng nhập
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Đăng nhập thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *         headers:
 *           Set-Cookie:
 *             schema:
 *               type: string
 *               example: accessToken=xxx; HttpOnly; refreshToken=yyy; HttpOnly
 *       401:
 *         description: Email hoặc mật khẩu không đúng
 */
router.post("/login", asyncHandler(authController.login));

/**
 * @swagger
 * /auth/v1/google:
 *   post:
 *     summary: Đăng nhập bằng Google (idToken từ client)
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idToken]
 *             properties:
 *               idToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Đăng nhập thành công
 */
router.post("/google", asyncHandler(authController.googleLogin));

/**
 * @swagger
 * /auth/v1/logout:
 *   post:
 *     summary: Đăng xuất
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *                 description: Access token hoặc refresh token
 *     responses:
 *       200:
 *         description: Đăng xuất thành công
 */
router.post("/logout", asyncHandler(authController.logout));

/**
 * @swagger
 * /auth/v1/refresh:
 *   post:
 *     summary: Làm mới access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token mới được tạo thành công
 */
router.post("/refresh", asyncHandler(authController.refresh));

/**
 * @swagger
 * /auth/v1/forgot-password:
 *   post:
 *     summary: Yêu cầu reset mật khẩu
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Gửi OTP thành công
 *       404:
 *         description: Không tìm thấy người dùng
 */
router.post("/forgot-password", asyncHandler(authController.forgotPassword));

/**
 * @swagger
 * /auth/v1/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu bằng OTP
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               otp:
 *                 type: string
 *                 description: Mã OTP gồm 6 chữ số
 *               password:
 *                 type: string
 *                 format: password
 *                 description: Mật khẩu mới
 *     responses:
 *       200:
 *         description: Mật khẩu đã được đặt lại thành công
 *       401:
 *         description: OTP không hợp lệ hoặc đã hết hạn
 */
router.post("/reset-password", asyncHandler(authController.resetPassword));

export const AuthRouter = router;
