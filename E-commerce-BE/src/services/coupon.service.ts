import { Repository, Like, EntityManager } from "typeorm";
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

	private isValidValue(value: any): boolean {
		return value !== null && value !== undefined && value !== "";
	}

	async createCoupon(req: CreateCouponReq): Promise<CouponRes> {
		const existingCoupon = await this.couponRepo.findOne({ where: { code: req.code } });
		if (existingCoupon) {
			throw new ApiException(ErrorCode.COUPON_CODE_ALREADY_EXISTS);
		}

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

	async getAllCoupons(query: CouponQueryReq): Promise<{ coupons: Coupon[]; totalCount: number }> {
		const queryBuilder = this.couponRepo.createQueryBuilder("coupon");

		if (this.isValidValue(query.search)) {
			queryBuilder.andWhere("(coupon.code LIKE :search OR coupon.name LIKE :search)", {
				search: `%${query.search}%`,
			});
		}

		if (this.isValidValue(query.type)) {
			queryBuilder.andWhere("coupon.type = :type", { type: query.type });
		}

		if (this.isValidValue(query.status)) {
			queryBuilder.andWhere("coupon.status = :status", { status: query.status });
		}

		const sortBy = query.sortBy || "createdAt";
		const sortOrder = query.sortOrder || "DESC";
		queryBuilder.orderBy(`coupon.${sortBy}`, sortOrder);

		const skip = (query.page! - 1) * query.limit!;
		queryBuilder.skip(skip).take(query.limit);

		const [coupons, totalCount] = await queryBuilder.getManyAndCount();
		return { coupons, totalCount };
	}

	async getCouponById(id: string): Promise<CouponRes> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}
		return CouponRes.fromEntity(coupon);
	}

	async updateCoupon(id: string, req: UpdateCouponReq): Promise<CouponRes> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}

		if (this.isValidValue(req.code) && req.code !== coupon.code) {
			const existingCoupon = await this.couponRepo.findOne({ where: { code: req.code } });
			if (existingCoupon) {
				throw new ApiException(ErrorCode.COUPON_CODE_ALREADY_EXISTS);
			}
			coupon.code = req.code!.toUpperCase();
		}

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

		if (this.isValidValue(req.startDate)) {
			coupon.startDate = new Date(req.startDate!);
		}
		if (this.isValidValue(req.endDate)) {
			coupon.endDate = new Date(req.endDate!);
		}

		if (coupon.endDate <= coupon.startDate) {
			throw new ApiException(ErrorCode.INVALID_DATE_RANGE);
		}

		const updatedCoupon = await this.couponRepo.save(coupon);
		return CouponRes.fromEntity(updatedCoupon);
	}

	async deleteCoupon(id: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id } });
		if (!coupon) {
			throw new ApiException(ErrorCode.COUPON_NOT_FOUND);
		}

		const usageCount = await this.usageRepo.count({ where: { couponId: id } });
		if (usageCount > 0) {
			throw new ApiException(ErrorCode.COUPON_CANNOT_DELETE_USED);
		}

		await this.couponRepo.remove(coupon);
	}

	async validateCoupon(code: string, userId: string | undefined, orderAmount: number, items: Array<any> = []) {
		const coupon = await this.couponRepo.findOne({ where: { code } });
		if (!coupon) {
			return { valid: false, reason: "NOT_FOUND" };
		}


		if (coupon.status !== "ACTIVE") {
			return { valid: false, reason: "INACTIVE" };
		}

		const now = new Date();
		if (now < coupon.startDate || now > coupon.endDate) {
			return { valid: false, reason: "EXPIRED" };
		}

		if (coupon.minOrderAmount && orderAmount < Number(coupon.minOrderAmount)) {
			return { valid: false, reason: "MIN_ORDER" };
		}

		if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit)
			return { valid: false, reason: "USAGE_LIMIT_EXCEEDED" };

		if (userId && coupon.usageLimitPerUser) {
			const count = await this.usageRepo.count({ where: { couponId: coupon.id, userId } });
			if (count >= coupon.usageLimitPerUser) return { valid: false, reason: "USER_USAGE_LIMIT_EXCEEDED" };
		}

		if (coupon.isFirstOrderOnly && userId) {
			const userOrderCount = await this.orderRepo.count({ where: { userId } });
			if (userOrderCount > 0) return { valid: false, reason: "NOT_FIRST_ORDER" };
		}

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
				return { valid: false, reason: "SCOPE_MISMATCH" };
			}
		}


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

	async getAvailableCoupons(): Promise<Coupon[]> {
		const now = new Date();


		const coupons = await this.couponRepo
			.createQueryBuilder("coupon")
			.where("coupon.status = :status", { status: CouponStatus.ACTIVE })
			.andWhere("coupon.startDate <= :now", { now })
			.andWhere("coupon.endDate >= :now", { now })
			.andWhere("(coupon.usageLimit IS NULL OR coupon.usedCount < coupon.usageLimit)")
			.orderBy("coupon.value", "DESC")
			.getMany();


		return coupons;
	}

	async applyCoupon(code: string, userId: string, orderNumber: string) {
		const coupon = await this.couponRepo.findOne({ where: { code } });
		if (!coupon) throw new ApiException(ErrorCode.NOT_FOUND, "Coupon not found");

		const order = await this.orderRepo.findOne({ where: { orderNumber }, relations: ["items"] });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		const validation = await this.validateCoupon(code, userId, Number(order.subtotalAmount), order.items || []);
		if (!validation.valid)
			throw new ApiException(ErrorCode.PAYMENT_ERROR, `Coupon invalid: ${validation.reason}`);

		const usage = this.usageRepo.create({ couponId: coupon.id, userId, orderId: order.id, usedAt: new Date() });
		await this.usageRepo.save(usage);

		order.couponId = coupon.id;
		order.discountAmount = validation.discount;
		order.totalAmount =
			Number(order.subtotalAmount) +
			Number(order.shippingFee || 0) +
			Number(order.taxAmount || 0) -
			Number(order.discountAmount || 0);
		await this.orderRepo.save(order);

		coupon.usedCount = (coupon.usedCount || 0) + 1;
		await this.couponRepo.save(coupon);

		return { order, coupon, usage };
	}

	async removeCouponFromOrder(orderNumber: string, userId: string) {
		const order = await this.orderRepo.findOne({ where: { orderNumber } });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		if (!order.couponId) throw new ApiException(ErrorCode.BAD_REQUEST, "No coupon applied");

		const couponId = order.couponId;
		await this.usageRepo.delete({ orderId: order.id });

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

	async applyCouponUsage(couponId: string, userId: string, orderId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (!coupon) return;

		// Idempotent: lượt dùng đã được ghi ngay trong transaction tạo đơn
		// (recordCouponUsageInTransaction). Đường finalize sau thanh toán
		// (MoMo callback / confirm-from-return) chỉ ghi cho đơn cũ chưa có dòng.
		const existingUsage = await this.usageRepo.findOne({ where: { orderId } });
		if (existingUsage) return;

		const usage = this.usageRepo.create({
			couponId: couponId,
			userId: userId,
			orderId: orderId,
			usedAt: new Date(),
		});
		await this.usageRepo.save(usage);

		coupon.usedCount = (coupon.usedCount || 0) + 1;
		await this.couponRepo.save(coupon);
	}

	async reserveCouponUsage(couponCode: string, userId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { code: couponCode.toUpperCase() } });
		if (!coupon) return;

		const currentUsage = await this.usageRepo.count({ where: { couponId: coupon.id } });
		const reservedUsage = (coupon.usedCount || 0) + 1;

		if (coupon.usageLimit && reservedUsage > coupon.usageLimit) {
			throw new ApiException(ErrorCode.COUPON_USAGE_LIMIT_EXCEEDED);
		}

		coupon.usedCount = reservedUsage;
		await this.couponRepo.save(coupon);

	}

	async releaseReservedCoupon(couponId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (!coupon) return;

		coupon.usedCount = Math.max(0, (coupon.usedCount || 0) - 1);
		await this.couponRepo.save(coupon);

	}

	/**
	 * Ghi lượt dùng coupon NGAY TRONG transaction tạo đơn (A6/H3): tăng
	 * usedCount + tạo dòng coupon_usages bằng chính EntityManager của
	 * transaction đó — đơn rollback thì lượt dùng cũng rollback, không còn
	 * cảnh "đã trừ lượt nhưng không có dòng usage" như reserve cũ.
	 * Kiểm tra lại usageLimit tại đây để hai request song song không cùng
	 * lọt qua validate rồi cùng ghi vượt trần toàn cục.
	 */
	async recordCouponUsageInTransaction(
		manager: EntityManager,
		coupon: Coupon,
		userId: string,
		orderId: string,
	): Promise<void> {
		const couponRepo = manager.getRepository(Coupon);
		const usageRepo = manager.getRepository(CouponUsage);

		const freshCoupon = await couponRepo.findOne({ where: { id: coupon.id } });
		if (!freshCoupon) return;

		if (freshCoupon.usageLimit && (freshCoupon.usedCount || 0) >= freshCoupon.usageLimit) {
			throw new ApiException(ErrorCode.COUPON_USAGE_LIMIT_EXCEEDED);
		}

		freshCoupon.usedCount = (freshCoupon.usedCount || 0) + 1;
		await couponRepo.save(freshCoupon);

		const usage = usageRepo.create({
			couponId: freshCoupon.id,
			userId,
			orderId,
			usedAt: new Date(),
		});
		await usageRepo.save(usage);
	}

	/**
	 * Nhả lượt dùng khi đơn bị huỷ (mọi đường huỷ đều qua
	 * OrderService.transitionOrderToCancelled): xoá dòng coupon_usages của
	 * đơn và giảm usedCount tương ứng. Đơn tạo trước đợt sửa A6 chỉ có
	 * reserve (usedCount đã tăng, chưa có dòng usage) -> không thấy dòng
	 * thì giảm đúng 1 như cơ chế release cũ.
	 */
	async releaseCouponUsageForOrder(orderId: string, couponId: string): Promise<void> {
		const coupon = await this.couponRepo.findOne({ where: { id: couponId } });
		if (!coupon) return;

		const usages = await this.usageRepo.find({ where: { orderId } });
		if (usages.length > 0) {
			await this.usageRepo.remove(usages);
			coupon.usedCount = Math.max(0, (coupon.usedCount || 0) - usages.length);
		} else {
			coupon.usedCount = Math.max(0, (coupon.usedCount || 0) - 1);
		}
		await this.couponRepo.save(coupon);
	}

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
		const availableCoupons = await this.getAvailableCoupons();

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

		return suggestions.sort((a, b) => {
			if (a.canApply && !b.canApply) return -1;
			if (!a.canApply && b.canApply) return 1;
			return b.discount - a.discount;
		});
	}
}
