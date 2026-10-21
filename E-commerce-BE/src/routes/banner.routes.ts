import { Router } from "express";
import { bannerController } from "../controllers/banner.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadFile, handleUploadError } from "../middleware/upload.middleware";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     BannerDetail:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: ID của banner
 *         title:
 *           type: string
 *           description: Tiêu đề banner
 *         imageUrl:
 *           type: string
 *           description: URL hình ảnh banner
 *         isActive:
 *           type: boolean
 *           description: Trạng thái hoạt động
 *         sortOrder:
 *           type: number
 *           description: Thứ tự sắp xếp
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Ngày tạo
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           description: Ngày cập nhật
 */

/**
 * @swagger
 * /banners:
 *   get:
 *     summary: Lấy danh sách banner
 *     tags: [Banners]
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái hoạt động
 *     responses:
 *       200:
 *         description: Danh sách banner
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/BannerDetail'
 *                     total:
 *                       type: number
 *                     retrievedAt:
 *                       type: string
 */
router.get("/", asyncHandler(bannerController.getAllBanners));

/**
 * @swagger
 * /banners/{id}:
 *   get:
 *     summary: Lấy banner theo ID
 *     tags: [Banners]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của banner
 *     responses:
 *       200:
 *         description: Banner chi tiết
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/BannerDetail'
 *       404:
 *         description: Banner not found
 */
router.get("/:id", asyncHandler(bannerController.getBannerById));

/**
 * @swagger
 * /banners:
 *   post:
 *     summary: Tạo banner mới (admin)
 *     tags: [Banners]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - file
 *             properties:
 *               title:
 *                 type: string
 *                 description: Tiêu đề banner
 *               sortOrder:
 *                 type: integer
 *                 default: 0
 *                 description: Thứ tự sắp xếp
 *               isActive:
 *                 type: boolean
 *                 default: true
 *                 description: Trạng thái hoạt động
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: File hình ảnh upload (bắt buộc)
 *     responses:
 *       201:
 *         description: Banner được tạo thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/BannerDetail'
 *       400:
 *         description: Image file is required
 */
router.post("/", authMiddleware, uploadFile, handleUploadError, asyncHandler(bannerController.createBanner));

/**
 * @swagger
 * /banners/{id}:
 *   put:
 *     summary: Cập nhật banner (admin)
 *     tags: [Banners]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của banner cần cập nhật
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 description: Tiêu đề banner
 *               sortOrder:
 *                 type: integer
 *                 description: Thứ tự sắp xếp
 *               isActive:
 *                 type: boolean
 *                 description: Trạng thái hoạt động
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: File hình ảnh upload (tùy chọn)
 *     responses:
 *       200:
 *         description: Banner được cập nhật thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/BannerDetail'
 *       404:
 *         description: Banner not found
 */
router.put("/:id", authMiddleware, uploadFile, handleUploadError, asyncHandler(bannerController.updateBanner));

/**
 * @swagger
 * /banners/{id}:
 *   delete:
 *     summary: Xóa banner (admin)
 *     tags: [Banners]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của banner cần xóa
 *     responses:
 *       200:
 *         description: Banner được xóa thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     success:
 *                       type: boolean
 *                     message:
 *                       type: string
 *       404:
 *         description: Banner not found
 */
router.delete("/:id", authMiddleware, asyncHandler(bannerController.deleteBanner));

export default router;
