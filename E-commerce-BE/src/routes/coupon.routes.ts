import { Router } from "express";
import { CouponController } from "../controllers/coupon.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware, authOptionalMiddleware } from "../middleware/auth.middleware";

const router = Router();
const couponController = new CouponController();

/**
 * @swagger
 * tags:
 *   - name: Coupons
 *     description: Coupon APIs (CRUD + validate, apply, remove)
 */

/**
 * @swagger
 * /coupons/available:
 *   get:
 *     summary: Get available coupons for users (public)
 *     description: Returns active coupons within validity period and still has usage available
 *     tags: [Coupons]
 *     responses:
 *       200:
 *         description: Available coupons retrieved successfully
 */
router.get("/available", couponController.getAvailableCoupons);

/**
 * @swagger
 * /coupons:
 *   get:
 *     summary: Get all coupons with pagination and filtering (admin)
 *     tags: [Coupons]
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
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [PERCENTAGE, FIXED_AMOUNT]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, INACTIVE, EXPIRED]
 *     responses:
 *       200:
 *         description: List of coupons retrieved successfully
 */
router.get("/", couponController.getAllCoupons);

/**
 * @swagger
 * /coupons/{id}:
 *   get:
 *     summary: Get coupon by ID
 *     tags: [Coupons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Coupon retrieved successfully
 *       404:
 *         description: Coupon not found
 */
router.get("/:id", couponController.getCouponById);

/**
 * @swagger
 * /coupons:
 *   post:
 *     summary: Create new coupon (admin)
 *     tags: [Coupons]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name, type, value, minOrderAmount, usageLimit, startDate, endDate]
 *             properties:
 *               code:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [PERCENTAGE, FIXED_AMOUNT]
 *               value:
 *                 type: number
 *               minOrderAmount:
 *                 type: number
 *               maxDiscountAmount:
 *                 type: number
 *               usageLimit:
 *                 type: integer
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               isFirstOrderOnly:
 *                 type: boolean
 *               applicableCategories:
 *                 type: array
 *                 items:
 *                   type: string
 *               applicableBrands:
 *                 type: array
 *                 items:
 *                   type: string
 *               applicableProducts:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Coupon created successfully
 */
router.post("/", authMiddleware, couponController.createCoupon);

/**
 * @swagger
 * /coupons/{id}:
 *   put:
 *     summary: Update coupon (admin)
 *     tags: [Coupons]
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
 *               code:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [PERCENTAGE, FIXED_AMOUNT]
 *               value:
 *                 type: number
 *               minOrderAmount:
 *                 type: number
 *               maxDiscountAmount:
 *                 type: number
 *               usageLimit:
 *                 type: integer
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               isFirstOrderOnly:
 *                 type: boolean
 *               applicableCategories:
 *                 type: array
 *                 items:
 *                   type: string
 *               applicableBrands:
 *                 type: array
 *                 items:
 *                   type: string
 *               applicableProducts:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Coupon updated successfully
 *       404:
 *         description: Coupon not found
 */
router.put("/:id", authMiddleware, couponController.updateCoupon);

/**
 * @swagger
 * /coupons/{id}:
 *   delete:
 *     summary: Delete coupon (admin)
 *     tags: [Coupons]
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
 *         description: Coupon deleted successfully
 *       404:
 *         description: Coupon not found
 *       400:
 *         description: Cannot delete coupon that has been used
 */
router.delete("/:id", authMiddleware, couponController.deleteCoupon);

/**
 * @swagger
 * tags:
 *   - name: Coupons
 *     description: Coupon APIs (validate, apply, admin)
 */

/**
 * @swagger
 * /coupons/validate:
 *   get:
 *     summary: Validate coupon code
 *     tags: [Coupons]
 *     parameters:
 *       - in: query
 *         name: code
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: orderAmount
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Validation result
 */
router.get("/validate", asyncHandler(couponController.validateCoupon));

/**
 * @swagger
 * /coupons/apply:
 *   post:
 *     summary: Apply coupon to an order (auth)
 *     tags: [Coupons]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, orderNumber]
 *             properties:
 *               code:
 *                 type: string
 *               orderNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Coupon applied
 */
router.post("/apply", authMiddleware, asyncHandler(couponController.applyCoupon));

/**
 * @swagger
 * /coupons/remove:
 *   post:
 *     summary: Remove coupon from order (auth)
 *     tags: [Coupons]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderNumber]
 *             properties:
 *               orderNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Coupon removed
 */
router.post("/remove", authMiddleware, asyncHandler(couponController.removeCoupon));

/**
 * @swagger
 * /coupons/suggestions:
 *   post:
 *     summary: Get coupon suggestions for order (auth)
 *     description: Returns applicable coupons sorted by discount amount
 *     tags: [Coupons]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderTotal, items]
 *             properties:
 *               orderTotal:
 *                 type: number
 *                 example: 500000
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     productId:
 *                       type: string
 *                     categoryId:
 *                       type: string
 *                     brandId:
 *                       type: string
 *                     quantity:
 *                       type: number
 *                     price:
 *                       type: number
 *     responses:
 *       200:
 *         description: Coupon suggestions retrieved successfully
 */
router.post("/suggestions", authOptionalMiddleware, asyncHandler(couponController.getSuggestedCoupons));

export default router;
