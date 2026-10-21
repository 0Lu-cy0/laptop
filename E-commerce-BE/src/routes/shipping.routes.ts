import { Router } from "express";
import { Request, Response } from "express";
import shippingService from "../services/shipping.service";
import asyncHandler from "../utils/asyncHandler";
import ApiResponse from "../dto/res/api.response";

const router = Router();

/**
 * @swagger
 * /shipping/calculate:
 *   post:
 *     summary: Tính phí ship dựa trên địa chỉ
 *     tags: [Shipping]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - address
 *               - district
 *               - city
 *               - orderTotal
 *             properties:
 *               address:
 *                 type: string
 *                 example: "123 Nguyễn Huệ"
 *               district:
 *                 type: string
 *                 example: "Quận 1"
 *               city:
 *                 type: string
 *                 example: "TP.HCM"
 *               orderTotal:
 *                 type: number
 *                 example: 5000000
 *     responses:
 *       200:
 *         description: Tính phí ship thành công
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
 *                     distance:
 *                       type: number
 *                       description: Khoảng cách (km)
 *                     estimatedTime:
 *                       type: number
 *                       description: Thời gian dự kiến (phút)
 *                     shippingFee:
 *                       type: number
 *                       description: Phí ship (VND)
 *                     freeShipping:
 *                       type: boolean
 *                       description: Miễn phí ship hay không
 */
router.post(
	"/calculate",
	asyncHandler(async (req: Request, res: Response) => {
		const { address, district, city, orderTotal } = req.body;

		console.log("📦 Shipping calculation request:", { address, district, city, orderTotal });

		if (!address || !district || !city || orderTotal === undefined) {
			return res
				.status(400)
				.json(new ApiResponse(false, "Thiếu thông tin địa chỉ hoặc giá trị đơn hàng", 400));
		}

		const result = await shippingService.calculateShippingFromAddress(address, district, city, orderTotal);

		console.log("✅ Shipping calculation result:", result);

		return res.status(200).json(new ApiResponse(true, "Tính phí ship thành công", 200, undefined, result));
	}),
);

/**
 * @swagger
 * /shipping/calculate-coordinates:
 *   post:
 *     summary: Tính phí ship dựa trên tọa độ
 *     tags: [Shipping]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - lat
 *               - lng
 *               - orderTotal
 *             properties:
 *               lat:
 *                 type: number
 *                 example: 10.762622
 *               lng:
 *                 type: number
 *                 example: 106.660172
 *               orderTotal:
 *                 type: number
 *                 example: 5000000
 *     responses:
 *       200:
 *         description: Tính phí ship thành công
 */
router.post(
	"/calculate-coordinates",
	asyncHandler(async (req: Request, res: Response) => {
		const { lat, lng, orderTotal } = req.body;

		if (lat === undefined || lng === undefined || orderTotal === undefined) {
			return res.status(400).json(new ApiResponse(false, "Thiếu thông tin tọa độ hoặc giá trị đơn hàng", 400));
		}

		const result = await shippingService.calculateShipping(lat, lng, orderTotal);

		return res.status(200).json(new ApiResponse(true, "Tính phí ship thành công", 200, undefined, result));
	}),
);

export default router;
