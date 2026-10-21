import { Request, Response } from "express";
import shippingService from "../services/shipping.service";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export class ShippingController {
	/**
	 * POST /api/shipping/calculate
	 * Tính phí ship và khoảng cách trước khi đặt hàng
	 */
	async calculateShipping(req: Request, res: Response) {
		try {
			const { address, district, city, orderTotal } = req.body;

			if (!address || !district || !city) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Thiếu thông tin địa chỉ");
			}

			const total = parseFloat(orderTotal) || 0;

			const result = await shippingService.calculateShippingFromAddress(address, district, city, total);

			res.json({
				success: true,
				data: {
					distance: result.distance,
					estimatedTime: result.estimatedTime,
					shippingFee: result.shippingFee,
					freeShipping: result.freeShipping,
				},
			});
		} catch (error) {
			if (error instanceof ApiException) {
				return res.status(400).json({
					success: false,
					message: error.message,
				});
			}

			console.error("Calculate shipping error:", error);
			res.status(500).json({
				success: false,
				message: "Không thể tính phí ship",
			});
		}
	}
}

export const shippingController = new ShippingController();
