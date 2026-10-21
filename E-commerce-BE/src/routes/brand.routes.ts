import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadLogo, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";
import { brandController } from "../controllers/brands.controller";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Brands
 *     description: API quản lý thương hiệu
 */

/**
 * @swagger
 * /brands:
 *   get:
 *     summary: Lấy danh sách thương hiệu
 *     tags: [Brands]
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái active
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo tên, mô tả hoặc quốc gia
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Số trang
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Số lượng mỗi trang
 *     responses:
 *       200:
 *         description: Danh sách thương hiệu
 */
router.get("/", asyncHandler(brandController.getAllBrands));

/**
 * @swagger
 * /brands/slug/{slug}:
 *   get:
 *     summary: Lấy thương hiệu theo slug
 *     tags: [Brands]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thương hiệu
 */
router.get("/slug/:slug", asyncHandler(brandController.getBrandBySlug));

/**
 * @swagger
 * /brands/simple:
 *   get:
 *     summary: Lấy danh sách thương hiệu đơn giản cho dropdown (chỉ id và name)
 *     tags: [Brands]
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái active (true/false)
 *     responses:
 *       200:
 *         description: Danh sách thương hiệu đơn giản
 */
router.get("/simple", asyncHandler(brandController.getSimpleBrands));

/**
 * @swagger
 * /brands/{id}:
 *   get:
 *     summary: Lấy thương hiệu theo ID
 *     tags: [Brands]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thương hiệu
 */

router.get("/:id", asyncHandler(brandController.getBrandById));

/**
 * @swagger
 * /brands:
 *   post:
 *     summary: Tạo thương hiệu (admin)
 *     tags: [Brands]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 description: Tên thương hiệu
 *               description:
 *                 type: string
 *                 description: Mô tả thương hiệu
 *               logo:
 *                 type: string
 *                 format: binary
 *                 description: Logo thương hiệu
 *               country:
 *                 type: string
 *                 description: Quốc gia
 *               isActive:
 *                 type: boolean
 *                 default: true
 *                 description: Trạng thái hoạt động
 *               sortOrder:
 *                 type: integer
 *                 default: 0
 *                 description: Thứ tự sắp xếp
 *     responses:
 *       201:
 *         description: Brand created
 */
router.post("/", authMiddleware, uploadLogo, handleUploadError, asyncHandler(brandController.createBrand));

/**
 * @swagger
 * /brands/{id}:
 *   put:
 *     summary: Cập nhật thương hiệu (admin)
 *     tags: [Brands]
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: Tên thương hiệu
 *               description:
 *                 type: string
 *                 description: Mô tả thương hiệu
 *               logo:
 *                 type: string
 *                 format: binary
 *                 description: Logo thương hiệu
 *               country:
 *                 type: string
 *                 description: Quốc gia
 *               isActive:
 *                 type: boolean
 *                 description: Trạng thái hoạt động
 *               sortOrder:
 *                 type: integer
 *                 description: Thứ tự sắp xếp
 *     responses:
 *       200:
 *         description: Brand updated
 */
router.put("/:id", authMiddleware, uploadLogo, handleUploadError, asyncHandler(brandController.updateBrand));

/**
 * @swagger
 * /brands/{id}:
 *   delete:
 *     summary: Xóa thương hiệu (admin)
 *     tags: [Brands]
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
 *         description: Brand deleted
 */
router.delete("/:id", authMiddleware, asyncHandler(brandController.deleteBrand));

export default router;
