import { Repository, Like } from "typeorm";
import AppDataSource from "../config/database";
import { Coupon, CouponType, CouponStatus } from "../entities/Coupon";
import { CouponUsage } from "../entities/CouponUsage";
import { Order } from "../entities/Order";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { CreateCouponReq, UpdateCouponReq, CouponQueryReq } from "../dto/req/coupon.req";
import { CouponRes } from "../dto/res/coupon.res";

export class CouponService {
	private couponRepo: Repository<Coupon>;
	private usageRepo: Repository<CouponUsage>;
	private orderRepo: Repository<Order>;

	constructor() {
		this.couponRepo = AppDataSource.getRepository(Coupon);
		this.usageRepo = AppDataSource.getRepository(CouponUsage);
		this.orderRepo = AppDataSource.getRepository(Order);
	}

	// Helper method to validate non-null/non-empty values
	private isValidValue(value: any): boolean {
		return value !== null && value !== undefined && value !== "";
	}

	// Create a new coupon
	async createCoupon(req: CreateCouponReq): Promise<CouponRes> {
		// Check if coupon code already exists
		const existingCoupon = await this.couponRepo.findOne({ where: { code: req.code } });
		if (existingCoupon) {
			throw new ApiException(ErrorCode.COUPON_CODE_ALREADY_EXISTS);
		}

		// Validate dates
		const startDate = new Date(req.startDate);
		const endDate = new Date(req.endDate);

		if (endDate <= startDate) {
			throw new ApiException(ErrorCode.INVALID_DATE_RANGE);
		}

		const coupon = new Coupon();
		coupon.code = req.code.toUpperCase();
		coupon.name = req.name;
		coupon.description = req.description;
		coupon.type = req.type;
		coupon.value = req.value;
		coupon.minOrderAmount = req.minOrderAmount;
		coupon.maxDiscountAmount = req.maxDiscountAmount;
		coupon.usageLimit = req.usageLimit;
		coupon.usedCount = 0;
		coupon.startDate = startDate;
		coupon.endDate = endDate;
		coupon.status = CouponStatus.ACTIVE;
		coupon.isFirstOrderOnly = req.isFirstOrderOnly || false;
		coupon.applicableCategories = req.applicableCategories;
		coupon.applicableBrands = req.applicableBrands;
		coupon.applicableProducts = req.applicableProducts;

		const savedCoupon = await this.couponRepo.save(coupon);
		return CouponRes.fromEntity(savedCoupon);
	}

	// Get all coupons with pagination and filtering
	async getAllCoupons(query: CouponQueryReq): Promise<{ coupons: Coupon[]; totalCount: number }> {
		const queryBuilder = this.couponRepo.createQueryBuilder("coupon");

		// Apply search filter
		if (this.isValidValue(query.search)) {
			queryBuilder.andWhere("(coupon.code LIKE :search OR coupon.name LIKE :search)", {
				search: `%${query.search}%`,
			});
		}

		// Apply type filter
		if (this.isValidValue(query.type)) {
			queryBuilder.andWhere("coupon.type = :type", { type: query.type });
		}

		// Apply status filter
		if (this.isValidValue(query.status)) {
			queryBuilder.andWhere("coupon.status = :status", { status: query.status });
		}

		// Apply sorting
		const sortBy = query.sortBy || "createdAt";
		const sortOrder = query.sortOrder || "DESC";
		queryBuilder.orderBy(`coupon.${sortBy}`, sortOrder);

		// Apply pagination
		const skip = (query.page! - 1) * query.limit!;
		queryBuilder.skip(skip).take(query.limit);

		const [coupons, totalCount] = await queryBuilder.getManyAndCount();
		return { coupons, totalCount };
	}

	// Get coupon by ID
	async getCouponById(id: string): Promise<CouponRes> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}
		return CouponRes.fromEntity(coupon);
	}

	// Update coupon
	async updateCoupon(id: string, req: UpdateCouponReq): Promise<CouponRes> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}

		// Check if new code conflicts with existing coupon
		if (this.isValidValue(req.code) && req.code !== coupon.code) {
			const existingCoupon = await this.couponRepo.findOne({ where: { code: req.code } });
			if (existingCoupon) {
				throw new ApiException(ErrorCode.COUPON_CODE_ALREADY_EXISTS);
			}
			coupon.code = req.code!.toUpperCase();
		}

		// Update other fields only if they have valid values
		if (this.isValidValue(req.name)) coupon.name = req.name!;
		if (req.description !== undefined) coupon.description = req.description;
		if (this.isValidValue(req.type)) coupon.type = req.type!;
		if (this.isValidValue(req.value)) coupon.value = req.value!;
		if (this.isValidValue(req.minOrderAmount)) coupon.minOrderAmount = req.minOrderAmount!;
		if (req.maxDiscountAmount !== undefined) coupon.maxDiscountAmount = req.maxDiscountAmount;
		if (this.isValidValue(req.usageLimit)) coupon.usageLimit = req.usageLimit!;
		if (req.isFirstOrderOnly !== undefined) coupon.isFirstOrderOnly = req.isFirstOrderOnly;
		if (req.applicableCategories !== undefined) coupon.applicableCategories = req.applicableCategories;
		if (req.applicableBrands !== undefined) coupon.applicableBrands = req.applicableBrands;
		if (req.applicableProducts !== undefined) coupon.applicableProducts = req.applicableProducts;

		// Update dates if provided
		if (this.isValidValue(req.startDate)) {
			coupon.startDate = new Date(req.startDate!);
		}
		if (this.isValidValue(req.endDate)) {
			coupon.endDate = new Date(req.endDate!);
		}

		// Validate date range
		if (coupon.endDate <= coupon.startDate) {
			throw new ApiException(ErrorCode.INVALID_DATE_RANGE);
		}

		const updatedCoupon = await this.couponRepo.save(coupon);
		return CouponRes.fromEntity(updatedCoupon);
	}

	// Delete coupon
	async deleteCoupon(id: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}

		// Check if coupon has been used
		const usageCount = await this.usageRepo.count({ where: { couponId: id } });
		if (usageCount > 0) {
			throw new ApiException(ErrorCode.COUPON_CANNOT_DELETE_USED);
		}

		await this.couponRepo.remove(coupon);
	}

	async validateCoupon(code: string, userId: string | undefined, orderAmount: number, items: Array<any> = []) {
		const coupon = await this.couponRepo.findOne({ where: { code } });
		if (!coupon) {
			console.log(`❌ Coupon ${code} not found`);
			return { valid: false, reason: "NOT_FOUND" };
		}

		console.log(`🎟️ Validating coupon ${code}:`, {
			status: coupon.status,
			orderAmount,
			minOrderAmount: coupon.minOrderAmount,
			isFirstOrderOnly: coupon.isFirstOrderOnly,
			applicableCategories: coupon.applicableCategories,
			applicableBrands: coupon.applicableBrands,
			applicableProducts: coupon.applicableProducts,
		});

		if (coupon.status !== "ACTIVE") {
			console.log(`❌ Coupon ${code} is ${coupon.status}`);
			return { valid: false, reason: "INACTIVE" };
		}

		const now = new Date();
		if (now < coupon.startDate || now > coupon.endDate) {
			console.log(
				`❌ Coupon ${code} expired. Now: ${now}, Start: ${coupon.startDate}, End: ${coupon.endDate}`,
			);
			return { valid: false, reason: "EXPIRED" };
		}

		if (coupon.minOrderAmount && orderAmount < Number(coupon.minOrderAmount)) {
			console.log(`❌ Coupon ${code} requires min order ${coupon.minOrderAmount}, got ${orderAmount}`);
			return { valid: false, reason: "MIN_ORDER" };
		}

		// usage limit global
		if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit)
			return { valid: false, reason: "USAGE_LIMIT_EXCEEDED" };

		// user-specific usage
		if (userId && coupon.usageLimitPerUser) {
			const count = await this.usageRepo.count({ where: { couponId: coupon.id, userId } });
			if (count >= coupon.usageLimitPerUser) return { valid: false, reason: "USER_USAGE_LIMIT_EXCEEDED" };
		}

		// first order only check
		if (coupon.isFirstOrderOnly && userId) {
			const userOrderCount = await this.orderRepo.count({ where: { userId } });
			if (userOrderCount > 0) return { valid: false, reason: "NOT_FIRST_ORDER" };
		}

		// applicable scope checks (categories/brands/products) if provided
		// Only check if the arrays exist AND are not empty
		const hasProductScope =
			coupon.applicableProducts &&
			Array.isArray(coupon.applicableProducts) &&
			coupon.applicableProducts.length > 0;
		const hasBrandScope =
			coupon.applicableBrands && Array.isArray(coupon.applicableBrands) && coupon.applicableBrands.length > 0;
		const hasCategoryScope =
			coupon.applicableCategories &&
			Array.isArray(coupon.applicableCategories) &&
			coupon.applicableCategories.length > 0;

		if (hasProductScope || hasBrandScope || hasCategoryScope) {
			let applicable = false;
			for (const it of items) {
				if (hasProductScope && coupon.applicableProducts!.includes(it.productId)) applicable = true;
				if (hasBrandScope && coupon.applicableBrands!.includes(it.brandId)) applicable = true;
				if (hasCategoryScope && coupon.applicableCategories!.includes(it.categoryId)) applicable = true;
			}

			if (!applicable) {
				console.log(`❌ Coupon ${code} scope mismatch. Items:`, items);
				return { valid: false, reason: "SCOPE_MISMATCH" };
			}
		}

		console.log(`✅ Coupon ${code} is valid!`);

		// compute discount
		let discount = 0;
		if (coupon.type === CouponType.PERCENTAGE) {
			discount = Math.min(
				orderAmount * (Number(coupon.value) / 100),
				Number(coupon.maxDiscountAmount || orderAmount),
			);
		} else {
			discount = Number(coupon.value);
		}

		return { valid: true, discount, coupon };
	}

	// Get available coupons for users (public, active only)
	async getAvailableCoupons(): Promise<Coupon[]> {
		const now = new Date();

		console.log("📋 Getting available coupons. Current time:", now);

		const coupons = await this.couponRepo
			.createQueryBuilder("coupon")
			.where("coupon.status = :status", { status: CouponStatus.ACTIVE })
			.andWhere("coupon.startDate <= :now", { now })
			.andWhere("coupon.endDate >= :now", { now })
			.andWhere("(coupon.usageLimit IS NULL OR coupon.usedCount < coupon.usageLimit)")
			.orderBy("coupon.value", "DESC")
			.getMany();

		console.log(
			`✅ Found ${coupons.length} available coupons:`,
			coupons.map((c) => c.code),
		);

		return coupons;
	}

	async applyCoupon(code: string, userId: string, orderNumber: string) {
		const coupon = await this.couponRepo.findOne({ where: { code } });
		if (!coupon) throw new ApiException(ErrorCode.NOT_FOUND, "Coupon not found");

		const order = await this.orderRepo.findOne({ where: { orderNumber } });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		// validate
		const validation = await this.validateCoupon(code, userId, Number(order.subtotalAmount), order.items || []);
		if (!validation.valid)
			throw new ApiException(ErrorCode.PAYMENT_ERROR, `Coupon invalid: ${validation.reason}`);

		// create usage
		const usage = this.usageRepo.create({ couponId: coupon.id, userId, orderId: order.id, usedAt: new Date() });
		await this.usageRepo.save(usage);

		// attach coupon to order
		order.couponId = coupon.id;
		order.discountAmount = validation.discount;
		order.totalAmount =
			Number(order.subtotalAmount) +
			Number(order.shippingFee || 0) +
			Number(order.taxAmount || 0) -
			Number(order.discountAmount || 0);
		await this.orderRepo.save(order);

		// increment usedCount
		coupon.usedCount = (coupon.usedCount || 0) + 1;
		await this.couponRepo.save(coupon);

		return { order, coupon, usage };
	}

	async removeCouponFromOrder(orderNumber: string, userId: string) {
		const order = await this.orderRepo.findOne({ where: { orderNumber } });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		if (!order.couponId) throw new ApiException(ErrorCode.BAD_REQUEST, "No coupon applied");

		const couponId = order.couponId;
		// remove usage
		await this.usageRepo.delete({ orderId: order.id });

		// decrement coupon usedCount
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (coupon && coupon.usedCount > 0) {
			coupon.usedCount = coupon.usedCount - 1;
			await this.couponRepo.save(coupon);
		}

		order.couponId = undefined;
		order.discountAmount = 0;
		order.totalAmount =
			Number(order.subtotalAmount) + Number(order.shippingFee || 0) + Number(order.taxAmount || 0);
		await this.orderRepo.save(order);

		return order;
	}

	// Apply coupon usage after successful payment (different from existing applyCoupon)
	async applyCouponUsage(couponId: string, userId: string, orderId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (!coupon) return;

		// Create usage record
		const usage = this.usageRepo.create({
			couponId: couponId,
			userId: userId,
			orderId: orderId,
			usedAt: new Date(),
		});
		await this.usageRepo.save(usage);

		// Increment usedCount
		coupon.usedCount = (coupon.usedCount || 0) + 1;
		await this.couponRepo.save(coupon);
	}

	// Reserve coupon when order is created (prevent other users from using it)
	async reserveCouponUsage(couponCode: string, userId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { code: couponCode.toUpperCase() } });
		if (!coupon) return;

		// Check if coupon is still available (within usage limit)
		const currentUsage = await this.usageRepo.count({ where: { couponId: coupon.id } });
		const reservedUsage = (coupon.usedCount || 0) + 1;

		if (coupon.usageLimit && reservedUsage > coupon.usageLimit) {
			throw new ApiException(ErrorCode.COUPON_USAGE_LIMIT_EXCEEDED);
		}

		// Temporarily increment usedCount to reserve the coupon
		// This will be finalized when payment is successful or rolled back if cancelled
		coupon.usedCount = reservedUsage;
		await this.couponRepo.save(coupon);

		console.log(`🎯 Coupon ${couponCode} reserved for user ${userId}, reserved count: ${reservedUsage}`);
	}

	// Release reserved coupon if order is cancelled or payment fails
	async releaseReservedCoupon(couponId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (!coupon) return;

		// Decrement usedCount to release the reservation
		coupon.usedCount = Math.max(0, (coupon.usedCount || 0) - 1);
		await this.couponRepo.save(coupon);

		console.log(`🎯 Coupon reservation released for coupon ID: ${couponId}`);
	}

	/**
	 * Gợi ý coupon phù hợp với đơn hàng
	 * Trả về các coupon có thể áp dụng, sắp xếp theo discount giảm dần
	 */
	async getSuggestedCoupons(
		userId: string,
		orderTotal: number,
		items: Array<{
			productId: string;
			categoryId?: string;
			brandId?: string;
			quantity: number;
			price: number;
		}>,
	): Promise<
		Array<{
			coupon: Coupon;
			discount: number;
			finalTotal: number;
			canApply: boolean;
			reason?: string;
		}>
	> {
		// Lấy tất cả coupon khả dụng
		const availableCoupons = await this.getAvailableCoupons();

		// Validate từng coupon và tính discount
		const suggestions = await Promise.all(
			availableCoupons.map(async (coupon) => {
				const validation = await this.validateCoupon(coupon.code, userId, orderTotal, items);

				return {
					coupon,
					discount: validation.discount || 0,
					finalTotal: orderTotal - (validation.discount || 0),
					canApply: validation.valid,
					reason: validation.reason,
				};
			}),
		);

		// Sắp xếp: coupon áp dụng được lên đầu, theo discount giảm dần
		return suggestions.sort((a, b) => {
			if (a.canApply && !b.canApply) return -1;
			if (!a.canApply && b.canApply) return 1;
			return b.discount - a.discount;
		});
	}
}
