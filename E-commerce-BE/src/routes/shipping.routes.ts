import { Router } from "express";
import { Request, Response } from "express";
import shippingService from "../services/shipping.service";
import asyncHandler from "../utils/asyncHandler";
import ApiResponse from "../dto/res/api.response";

const router = Router();

router.post(
	"/calculate",
	asyncHandler(async (req: Request, res: Response) => {
		const { address, district, city, ward, orderTotal } = req.body;


		if (!address || !city || orderTotal === undefined) {
			return res
				.status(400)
				.json(new ApiResponse(false, "Thiếu thông tin địa chỉ hoặc giá trị đơn hàng", 400));
		}

		const result = await shippingService.calculateShippingFromAddress(address, district ?? null, city, orderTotal, ward);


		return res.status(200).json(new ApiResponse(true, "Tính phí ship thành công", 200, undefined, result));
	}),
);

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
