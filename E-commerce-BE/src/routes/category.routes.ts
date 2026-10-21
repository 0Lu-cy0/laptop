import { Router } from "express";
import * as categoryController from "../controllers/category.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadSingle, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Categories
 *     description: API quản lý danh mục
 */

/**
 * @swagger
 * /categories/simple:
 *   get:
 *     summary: Lấy danh sách danh mục đơn giản cho dropdown (chỉ id và name)
 *     tags: [Categories]
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái active (true/false)
 *     responses:
 *       200:
 *         description: Danh sách danh mục đơn giản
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
 *                   example: "Categories retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: "uuid-string"
 *                       name:
 *                         type: string
 *                         example: "Gaming Laptop"
 */
router.get("/simple", asyncHandler(categoryController.getSimpleCategories));

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: Lấy danh sách danh mục
 *     tags: [Categories]
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái active (true/false)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Số trang (nếu pagination được implement)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Kích thước trang
 *     responses:
 *       200:
 *         description: Danh sách danh mục
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 */
router.get("/", asyncHandler(categoryController.getAllCategories));

/**
 * @swagger
 * /categories/slug/{slug}:
 *   get:
 *     summary: Lấy chi tiết danh mục theo slug
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Slug của danh mục
 *     responses:
 *       200:
 *         description: Chi tiết danh mục
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Không tìm thấy danh mục
 */
router.get("/slug/:slug", asyncHandler(categoryController.getCategoryBySlug));

/**
 * @swagger
 * /categories/{id}:
 *   get:
 *     summary: Lấy chi tiết danh mục theo ID
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID danh mục
 *     responses:
 *       200:
 *         description: Chi tiết danh mục
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Không tìm thấy danh mục
 */
router.get("/:id", asyncHandler(categoryController.getCategoryById));

/**
 * @swagger
 * /categories:
 *   post:
 *     summary: Tạo danh mục mới (admin)
 *     tags: [Categories]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, slug]
 *             properties:
 *               name:
 *                 type: string
 *                 description: Tên danh mục
 *               slug:
 *                 type: string
 *                 description: Slug (unique)
 *               description:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Ảnh danh mục
 *               sortOrder:
 *                 type: integer
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Tạo danh mục thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Dữ liệu không hợp lệ
 */
router.post("/", authMiddleware, uploadSingle, handleUploadError, asyncHandler(categoryController.createCategory));

/**
 * @swagger
 * /categories/{id}:
 *   put:
 *     summary: Cập nhật danh mục (admin)
 *     tags: [Categories]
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
 *               slug:
 *                 type: string
 *               description:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *               sortOrder:
 *                 type: integer
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Cập nhật danh mục thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       404:
 *         description: Không tìm thấy danh mục
 */
router.put("/:id", authMiddleware, uploadSingle, handleUploadError, asyncHandler(categoryController.updateCategory));

/**
 * @swagger
 * /categories/{id}:
 *   delete:
 *     summary: Xóa danh mục (admin)
 *     tags: [Categories]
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
 *       400:
 *         description: Không thể xóa danh mục có sản phẩm liên kết
 *       404:
 *         description: Không tìm thấy danh mục
 */
router.delete("/:id", authMiddleware, asyncHandler(categoryController.deleteCategory));

export default router;
