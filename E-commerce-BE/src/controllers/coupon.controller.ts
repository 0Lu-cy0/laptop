import { Request, Response } from "express";
import { CouponService } from "../services/coupon.service";
import { CreateCouponReq, UpdateCouponReq, CouponQueryReq } from "../dto/req/coupon.req";
import { CouponDetailRes, CouponListRes } from "../dto/res/coupon.res";
import asyncHandler from "../utils/asyncHandler";
import ApiResponse from "../dto/res/api.response";

export class CouponController {
	private couponService: CouponService;

	constructor() {
		this.couponService = new CouponService();
	}

	// Get all coupons with pagination and filtering
	getAllCoupons = asyncHandler(async (req: Request, res: Response) => {
		const query = new CouponQueryReq(req.query);
		const { coupons, totalCount } = await this.couponService.getAllCoupons(query);

		const couponListRes = new CouponListRes(coupons, totalCount, query.page!, query.limit!);
		const apiResponse = CouponListRes.toApiFormat(couponListRes);

		res.status(200).json(apiResponse);
	});

	// Get coupon by ID
	getCouponById = asyncHandler(async (req: Request, res: Response) => {
		const { id } = req.params;
		const coupon = await this.couponService.getCouponById(id);

		const apiResponse = CouponDetailRes.toApiFormat(coupon);
		res.status(200).json(apiResponse);
	});

	// Create new coupon
	createCoupon = asyncHandler(async (req: Request, res: Response) => {
		const createReq = new CreateCouponReq(req.body);
		const coupon = await this.couponService.createCoupon(createReq);

		const apiResponse = ApiResponse.success(coupon, "Coupon created successfully");
		res.status(201).json(apiResponse);
	});

	// Update coupon
	updateCoupon = asyncHandler(async (req: Request, res: Response) => {
		const { id } = req.params;
		const updateReq = new UpdateCouponReq(req.body);
		const coupon = await this.couponService.updateCoupon(id, updateReq);

		const apiResponse = ApiResponse.success(coupon, "Coupon updated successfully");
		res.status(200).json(apiResponse);
	});

	// Delete coupon
	deleteCoupon = asyncHandler(async (req: Request, res: Response) => {
		const { id } = req.params;
		await this.couponService.deleteCoupon(id);

		const apiResponse = ApiResponse.success(null, "Coupon deleted successfully");
		res.status(200).json(apiResponse);
	});

	// Get available coupons for users (public)
	getAvailableCoupons = asyncHandler(async (req: Request, res: Response) => {
		const coupons = await this.couponService.getAvailableCoupons();
		const apiResponse = ApiResponse.success(coupons, "Available coupons retrieved successfully");
		res.status(200).json(apiResponse);
	});

	// Validate coupon (existing method)
	validateCoupon = asyncHandler(async (req: Request, res: Response) => {
		const { code, orderAmount } = req.query;
		const userId = (req as any).user?.id;

		if (!code) {
			const apiResponse = ApiResponse.error("Coupon code is required");
			return res.status(400).json(apiResponse);
		}

		const result = await this.couponService.validateCoupon(code as string, userId, Number(orderAmount) || 0);
		const apiResponse = ApiResponse.success(result, "Coupon validation result");

		res.status(200).json(apiResponse);
	});

	// Apply coupon (existing method)
	applyCoupon = asyncHandler(async (req: Request, res: Response) => {
		const { code } = req.params;
		const { orderNumber } = req.body;
		const userId = (req as any).user?.id;

		const result = await this.couponService.applyCoupon(code, userId, orderNumber);
		const apiResponse = ApiResponse.success(result, "Coupon applied successfully");

		res.status(200).json(apiResponse);
	});

	// Remove coupon (existing method)
	removeCoupon = asyncHandler(async (req: Request, res: Response) => {
		const { orderNumber } = req.body;
		const userId = (req as any).user?.id;

		const result = await this.couponService.removeCouponFromOrder(orderNumber, userId);
		const apiResponse = ApiResponse.success(result, "Coupon removed successfully");

		res.status(200).json(apiResponse);
	});

	// Get suggested coupons for order
	getSuggestedCoupons = asyncHandler(async (req: Request, res: Response) => {
		const userId = (req as any).user?.id;
		const { orderTotal, items } = req.body;

		if (!orderTotal || !items || !Array.isArray(items)) {
			const apiResponse = ApiResponse.error("orderTotal and items are required");
			return res.status(400).json(apiResponse);
		}

		const suggestions = await this.couponService.getSuggestedCoupons(userId, Number(orderTotal), items);
		const apiResponse = ApiResponse.success(suggestions, "Coupon suggestions retrieved successfully");

		res.status(200).json(apiResponse);
	});
}
