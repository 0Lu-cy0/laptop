import { Router } from "express";
import * as productController from "../controllers/product.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadMultiple, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

/**
 * @swagger
 * /products:
 *   get:
 *     summary: Lấy danh sách sản phẩm
 *     tags: [Products]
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
 *           default: 12
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: string
 *       - in: query
 *         name: brandId
 *         schema:
 *           type: string
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, price, createdAt, rating, sold, viewCount]
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [ASC, DESC]
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm
 */
router.get("/", asyncHandler(productController.getAllProducts));

/**
 * @swagger
 * /products/featured:
 *   get:
 *     summary: Lấy sản phẩm nổi bật
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm nổi bật
 */
router.get("/featured", asyncHandler(productController.getFeaturedProducts));

/**
 * @swagger
 * /products/new-arrivals:
 *   get:
 *     summary: Lấy sản phẩm mới về
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm mới
 */
router.get("/new-arrivals", asyncHandler(productController.getNewArrivals));

/**
 * @swagger
 * /products/best-sellers:
 *   get:
 *     summary: Lấy sản phẩm bán chạy
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm bán chạy
 */
router.get("/best-sellers", asyncHandler(productController.getBestSellers));

/**
 * @swagger
 * /products/slug/{slug}:
 *   get:
 *     summary: Lấy sản phẩm theo slug
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Chi tiết sản phẩm
 *       404:
 *         description: Không tìm thấy sản phẩm
 */
router.get("/slug/:slug", asyncHandler(productController.getProductBySlug));

/**
 * @swagger
 * /products/{id}:
 *   get:
 *     summary: Lấy sản phẩm theo ID
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Chi tiết sản phẩm
 *       404:
 *         description: Không tìm thấy sản phẩm
 */
router.get("/:id", asyncHandler(productController.getProductById));

/**
 * @swagger
 * /products:
 *   post:
 *     summary: Tạo sản phẩm mới (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, sku, slug, description, price, stock]
 *             properties:
 *               name:
 *                 type: string
 *                 description: Tên sản phẩm
 *               sku:
 *                 type: string
 *                 description: Mã SKU của sản phẩm (duy nhất)
 *               slug:
 *                 type: string
 *                 description: Slug URL của sản phẩm (duy nhất)
 *               description:
 *                 type: string
 *                 description: Mô tả sản phẩm
 *               price:
 *                 type: number
 *                 minimum: 0
 *                 description: Giá sản phẩm (VND)
 *               stock:
 *                 type: integer
 *                 minimum: 0
 *                 description: Số lượng tồn kho
 *               categoryName:
 *                 type: string
 *                 description: Tên danh mục sản phẩm (tự động tạo nếu chưa tồn tại)
 *               brandName:
 *                 type: string
 *                 description: Tên thương hiệu (tự động tạo nếu chưa tồn tại)
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, INACTIVE, OUT_OF_STOCK]
 *                 default: ACTIVE
 *                 description: Trạng thái sản phẩm
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Hình ảnh sản phẩm (tối đa 5 ảnh)
 *     responses:
 *       201:
 *         description: Tạo sản phẩm thành công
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
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       401:
 *         description: Chưa đăng nhập hoặc không có quyền
 *       409:
 *         description: SKU hoặc Slug đã tồn tại
 *       500:
 *         description: Lỗi server
 */
router.post("/", authMiddleware, uploadMultiple, handleUploadError, asyncHandler(productController.createProduct));

/**
 * @swagger
 * /products/{id}:
 *   put:
 *     summary: Cập nhật sản phẩm (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của sản phẩm cần cập nhật
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             properties:
 *               name:
 *                 type: string
 *                 description: Tên sản phẩm
 *               sku:
 *                 type: string
 *                 description: Mã SKU của sản phẩm
 *               slug:
 *                 type: string
 *                 description: Slug URL của sản phẩm
 *               description:
 *                 type: string
 *                 description: Mô tả sản phẩm
 *               price:
 *                 type: number
 *                 description: Giá sản phẩm
 *               stock:
 *                 type: integer
 *                 description: Số lượng tồn kho
 *               categoryName:
 *                 type: string
 *                 description: Tên danh mục sản phẩm (tự động tạo nếu chưa tồn tại)
 *               brandName:
 *                 type: string
 *                 description: Tên thương hiệu (tự động tạo nếu chưa tồn tại)
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, INACTIVE, OUT_OF_STOCK]
 *                 description: Trạng thái sản phẩm
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Hình ảnh sản phẩm (tối đa 5 ảnh)
 *     responses:
 *       200:
 *         description: Cập nhật sản phẩm thành công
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
 *       400:
 *         description: Dữ liệu không hợp lệ hoặc không có data nào để cập nhật
 *       401:
 *         description: Chưa đăng nhập hoặc không có quyền
 *       404:
 *         description: Không tìm thấy sản phẩm
 *       500:
 *         description: Lỗi server
 */
router.put("/:id", authMiddleware, uploadMultiple, handleUploadError, asyncHandler(productController.updateProduct));

/**
 * @swagger
 * /products/{id}:
 *   delete:
 *     summary: Xóa sản phẩm (Admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của sản phẩm cần xóa
 *     responses:
 *       200:
 *         description: Xóa sản phẩm thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Chưa đăng nhập hoặc không có quyền
 *       404:
 *         description: Không tìm thấy sản phẩm
 *       500:
 *         description: Lỗi server
 */
router.delete("/:id", authMiddleware, asyncHandler(productController.deleteProduct));

router.post(
	"/:id/images",
	authMiddleware,
	uploadMultiple,
	handleUploadError,
	asyncHandler(productController.addProductImages),
);

router.delete("/:id/images/:imageId", authMiddleware, asyncHandler(productController.removeProductImage));

export default router;
