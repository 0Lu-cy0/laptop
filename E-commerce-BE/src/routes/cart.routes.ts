import { Router } from "express";
import * as cartController from "../controllers/cart.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

// All cart routes require authentication AND active user status
router.use(authMiddleware);
router.use(checkUserActiveStatus);

/**
 * @swagger
 * tags:
 *   - name: Cart
 *     description: API quản lý giỏ hàng
 */

/**
 * @swagger
 * /cart:
 *   get:
 *     summary: Lấy giỏ hàng của user
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Chi tiết giỏ hàng
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 */
router.get("/", asyncHandler(cartController.getCart));

/**
 * @swagger
 * /cart/summary:
 *   get:
 *     summary: Lấy tóm tắt giỏ hàng
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Tóm tắt giỏ hàng (tổng tiền, số lượng)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartSummaryResponse'
 */
router.get("/summary", asyncHandler(cartController.getCartSummary));

/**
 * @swagger
 * /cart/items:
 *   post:
 *     summary: Thêm sản phẩm vào giỏ
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AddToCartRequest'
 *           example:
 *             productId: "uuid-of-product"
 *             quantity: 2
 *     responses:
 *       200:
 *         description: Giỏ hàng sau khi thêm
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 */
router.post("/items", asyncHandler(cartController.addToCart));

/**
 * @swagger
 * /cart/items/bulk:
 *   post:
 *     summary: Thêm nhiều sản phẩm vào giỏ cùng lúc
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - items
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - productId
 *                     - quantity
 *                   properties:
 *                     productId:
 *                       type: string
 *                       format: uuid
 *                       description: ID của sản phẩm
 *                     quantity:
 *                       type: integer
 *                       minimum: 1
 *                       description: Số lượng sản phẩm
 *           example:
 *             items:
 *               - productId: "uuid-of-product-1"
 *                 quantity: 2
 *               - productId: "uuid-of-product-2"
 *                 quantity: 1
 *               - productId: "uuid-of-product-3"
 *                 quantity: 3
 *     responses:
 *       200:
 *         description: Giỏ hàng sau khi thêm nhiều sản phẩm
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       400:
 *         description: Lỗi validation hoặc không đủ hàng
 */
router.post("/items/bulk", asyncHandler(cartController.addMultipleToCart));

/**
 * @swagger
 * /cart/items/{itemId}:
 *   put:
 *     summary: Cập nhật số lượng sản phẩm trong giỏ
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCartItemRequest'
 *           example:
 *             quantity: 3
 *     responses:
 *       200:
 *         description: Giỏ hàng sau khi cập nhật
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 */
router.put("/items/:itemId", asyncHandler(cartController.updateCartItem));

/**
 * @swagger
 * /cart/items/{itemId}:
 *   delete:
 *     summary: Xóa sản phẩm khỏi giỏ
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Giỏ hàng sau khi xóa sản phẩm
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 */
router.delete("/items/:itemId", asyncHandler(cartController.removeFromCart));

/**
 * @swagger
 * /cart/clear:
 *   delete:
 *     summary: Xóa toàn bộ giỏ hàng
 *     tags: [Cart]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Giỏ hàng sau khi xoá
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 */
router.delete("/clear", asyncHandler(cartController.clearCart));

export default router;
