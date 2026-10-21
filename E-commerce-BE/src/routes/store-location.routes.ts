import { Router } from "express";
import * as storeLocationController from "../controllers/store-location.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Store Locations
 *   description: API quản lý địa chỉ cửa hàng
 */

// ==================== PUBLIC ROUTES ====================

/**
 * @swagger
 * /store-locations:
 *   get:
 *     summary: Lấy danh sách địa chỉ cửa hàng (public)
 *     tags: [Store Locations]
 *     responses:
 *       200:
 *         description: Lấy danh sách thành công
 */
router.get("/", asyncHandler(storeLocationController.getAllStoreLocations));

/**
 * @swagger
 * /store-locations/main:
 *   get:
 *     summary: Lấy địa chỉ cửa hàng chính
 *     tags: [Store Locations]
 *     responses:
 *       200:
 *         description: Lấy địa chỉ chính thành công
 */
router.get("/main", asyncHandler(storeLocationController.getMainStoreLocation));

// ==================== ADMIN ROUTES ====================

/**
 * @swagger
 * /store-locations/admin/all:
 *   get:
 *     summary: Lấy tất cả địa chỉ cửa hàng (bao gồm inactive) - Admin only
 *     tags: [Store Locations]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Lấy danh sách thành công
 */
router.get(
	"/admin/all",
	authMiddleware,
	adminMiddleware,
	asyncHandler(storeLocationController.getAllStoreLocationsAdmin),
);

/**
 * @swagger
 * /store-locations/admin:
 *   post:
 *     summary: Tạo địa chỉ cửa hàng mới - Admin only
 *     tags: [Store Locations]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - address
 *               - ward
 *               - district
 *               - city
 *               - latitude
 *               - longitude
 *               - phone
 *             properties:
 *               name:
 *                 type: string
 *               address:
 *                 type: string
 *               ward:
 *                 type: string
 *               district:
 *                 type: string
 *               city:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *               description:
 *                 type: string
 *               openingHours:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               isMain:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Tạo địa chỉ thành công
 */
router.post("/admin", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.createStoreLocation));

/**
 * @swagger
 * /store-locations/admin/{id}:
 *   get:
 *     summary: Lấy chi tiết địa chỉ cửa hàng - Admin only
 *     tags: [Store Locations]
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
router.get("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.getStoreLocationById));

/**
 * @swagger
 * /store-locations/admin/{id}:
 *   put:
 *     summary: Cập nhật địa chỉ cửa hàng - Admin only
 *     tags: [Store Locations]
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
 *         description: Cập nhật thành công
 */
router.put("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.updateStoreLocation));

/**
 * @swagger
 * /store-locations/admin/{id}:
 *   delete:
 *     summary: Xóa địa chỉ cửa hàng - Admin only
 *     tags: [Store Locations]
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
 *         description: Xóa thành công
 */
router.delete("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.deleteStoreLocation));

export default router;
