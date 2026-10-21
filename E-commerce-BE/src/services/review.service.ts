import { AppDataSource } from "../config/database";
import { Review, ReviewStatus } from "../entities/Review";
import { Product } from "../entities/Product";
import { User } from "../entities/User";
import { Order } from "../entities/Order";
import { OrderItem } from "../entities/OrderItem";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { CreateReviewReq, UpdateReviewReq, AdminReviewActionReq } from "../dto/req/review.req";
import { ReviewRes, ReviewStatsRes } from "../dto/res/review.res";
import { Not, In } from "typeorm";
import { PaymentStatus } from "../common/PaymentStatus";

export class ReviewService {
	private reviewRepository = AppDataSource.getRepository(Review);
	private productRepository = AppDataSource.getRepository(Product);
	private userRepository = AppDataSource.getRepository(User);
	private orderRepository = AppDataSource.getRepository(Order);
	private orderItemRepository = AppDataSource.getRepository(OrderItem);

	/**
	 * Tạo review mới - chỉ user đã mua hàng mới được review
	 */
	async createReview(userId: string, data: CreateReviewReq): Promise<ReviewRes> {
		// 1. Kiểm tra product tồn tại
		const product = await this.productRepository.findOne({
			where: { id: data.productId },
		});
		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Sản phẩm không tồn tại");
		}

		// 2. Kiểm tra user đã mua sản phẩm này chưa
		const hasPurchased = await this.checkUserPurchasedProduct(userId, data.productId);

		// 3. Kiểm tra user đã review sản phẩm này chưa
		const existingReview = await this.reviewRepository.findOne({
			where: {
				userId,
				productId: data.productId,
			},
		});
		if (existingReview) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Bạn đã đánh giá sản phẩm này rồi");
		}

		// 4. Validate data
		this.validateReviewData(data);

		// 5. Tạo review
		const review = this.reviewRepository.create({
			...data,
			userId,
			status: ReviewStatus.APPROVED, // Tự động duyệt (không cần admin kiểm duyệt)
			isVerifiedPurchase: hasPurchased,
			likeCount: 0,
			dislikeCount: 0,
		});

		await this.reviewRepository.save(review);

		// 6. Load relations
		const savedReview = await this.reviewRepository.findOne({
			where: { id: review.id },
			relations: ["user", "product"],
		});

		if (!savedReview) {
			throw new ApiException(ErrorCode.INTERNAL_ERROR, "Lỗi khi tạo đánh giá");
		}

		return new ReviewRes(savedReview);
	}

	/**
	 * Cập nhật review của user
	 */
	async updateReview(userId: string, reviewId: string, data: UpdateReviewReq): Promise<ReviewRes> {
		// 1. Tìm review
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
			relations: ["user", "product"],
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		// 2. Kiểm tra quyền sở hữu
		if (review.userId !== userId) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Bạn không có quyền sửa đánh giá này");
		}

		// 3. Không cho phép sửa nếu đã bị reject
		if (review.status === ReviewStatus.REJECTED) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Không thể sửa đánh giá đã bị từ chối");
		}

		// 4. Validate data
		if (data.rating || data.comment || data.title) {
			this.validateReviewData({
				rating: data.rating || review.rating,
				comment: data.comment || review.comment,
				title: data.title || review.title,
			} as CreateReviewReq);
		}

		// 5. Cập nhật
		Object.assign(review, data);

		// Nếu sửa thì đặt lại về PENDING
		if (review.status === ReviewStatus.APPROVED) {
			review.status = ReviewStatus.PENDING;
		}

		await this.reviewRepository.save(review);

		return new ReviewRes(review);
	}

	/**
	 * Xóa review của user
	 */
	async deleteReview(userId: string, reviewId: string): Promise<void> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		if (review.userId !== userId) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Bạn không có quyền xóa đánh giá này");
		}

		await this.reviewRepository.remove(review);
	}

	/**
	 * Lấy danh sách reviews của 1 sản phẩm (public)
	 */
	async getProductReviews(
		productId: string,
		page: number = 1,
		limit: number = 10,
		rating?: number,
		sortBy: "newest" | "oldest" | "highest" | "lowest" | "helpful" = "newest",
	): Promise<{ reviews: ReviewRes[]; total: number; page: number; totalPages: number }> {
		const skip = (page - 1) * limit;

		// Build where clause
		const where: any = {
			productId,
			status: ReviewStatus.APPROVED, // Chỉ hiển thị review đã duyệt
		};
		if (rating) {
			where.rating = rating;
		}

		// Build order clause
		let order: any = {};
		switch (sortBy) {
			case "newest":
				order.createdAt = "DESC";
				break;
			case "oldest":
				order.createdAt = "ASC";
				break;
			case "highest":
				order.rating = "DESC";
				break;
			case "lowest":
				order.rating = "ASC";
				break;
			case "helpful":
				order.likeCount = "DESC";
				break;
		}

		const [reviews, total] = await this.reviewRepository.findAndCount({
			where,
			relations: ["user", "product"],
			skip,
			take: limit,
			order,
		});

		return {
			reviews: reviews.map((r) => new ReviewRes(r)),
			total,
			page,
			totalPages: Math.ceil(total / limit),
		};
	}

	/**
	 * Lấy thống kê reviews của sản phẩm
	 */
	async getProductReviewStats(productId: string): Promise<ReviewStatsRes> {
		const reviews = await this.reviewRepository.find({
			where: {
				productId,
				status: ReviewStatus.APPROVED,
			},
		});

		const totalReviews = reviews.length;
		const averageRating = totalReviews > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews : 0;

		const ratingDistribution = {
			5: reviews.filter((r) => r.rating === 5).length,
			4: reviews.filter((r) => r.rating === 4).length,
			3: reviews.filter((r) => r.rating === 3).length,
			2: reviews.filter((r) => r.rating === 2).length,
			1: reviews.filter((r) => r.rating === 1).length,
		};

		const verifiedCount = reviews.filter((r) => r.isVerifiedPurchase).length;
		const verifiedPurchasePercentage = totalReviews > 0 ? (verifiedCount / totalReviews) * 100 : 0;

		return {
			totalReviews,
			averageRating: Math.round(averageRating * 10) / 10, // Round to 1 decimal
			ratingDistribution,
			verifiedPurchasePercentage: Math.round(verifiedPurchasePercentage),
		};
	}

	/**
	 * Lấy reviews của user hiện tại
	 */
	async getMyReviews(
		userId: string,
		page: number = 1,
		limit: number = 10,
	): Promise<{ reviews: ReviewRes[]; total: number; page: number; totalPages: number }> {
		const skip = (page - 1) * limit;

		const [reviews, total] = await this.reviewRepository.findAndCount({
			where: { userId },
			relations: ["user", "product"],
			skip,
			take: limit,
			order: { createdAt: "DESC" },
		});

		return {
			reviews: reviews.map((r) => new ReviewRes(r)),
			total,
			page,
			totalPages: Math.ceil(total / limit),
		};
	}

	/**
	 * Lấy danh sách sản phẩm user đã mua nhưng chưa review
	 */
	async getProductsToReview(
		userId: string,
	): Promise<{ productId: string; productName: string; productImage?: string; orderId: string; orderDate: Date }[]> {
		// 1. Lấy tất cả order items của user đã thanh toán
		const orderItems = await this.orderItemRepository
			.createQueryBuilder("orderItem")
			.innerJoin("orderItem.order", "order")
			.innerJoin("orderItem.product", "product")
			.where("order.userId = :userId", { userId })
			.andWhere("order.paymentStatus = :paymentStatus", { paymentStatus: PaymentStatus.COMPLETED })
			.select([
				"orderItem.productId as productId",
				"product.name as productName",
				"product.thumbnailImage as productImage",
				"order.id as orderId",
				"order.createdAt as orderDate",
			])
			.getRawMany();

		// 2. Lấy danh sách product đã review
		const reviewedProductIds = await this.reviewRepository
			.createQueryBuilder("review")
			.where("review.userId = :userId", { userId })
			.select("review.productId")
			.getRawMany()
			.then((results) => results.map((r) => r.review_productId));

		// 3. Filter những product chưa review
		const productsToReview = orderItems
			.filter((item) => !reviewedProductIds.includes(item.productId))
			.map((item) => ({
				productId: item.productId,
				productName: item.productName,
				productImage: item.productImage,
				orderId: item.orderId,
				orderDate: item.orderDate,
			}));

		// 4. Remove duplicates (cùng 1 product)
		const uniqueProducts = Array.from(new Map(productsToReview.map((item) => [item.productId, item])).values());

		return uniqueProducts;
	}

	/**
	 * ADMIN: Lấy tất cả reviews (filter theo status)
	 */
	async getAllReviews(
		page: number = 1,
		limit: number = 20,
		status?: ReviewStatus,
		productId?: string,
	): Promise<{ reviews: ReviewRes[]; total: number; page: number; totalPages: number }> {
		const skip = (page - 1) * limit;

		const where: any = {};
		if (status) {
			where.status = status;
		}
		if (productId) {
			where.productId = productId;
		}

		const [reviews, total] = await this.reviewRepository.findAndCount({
			where,
			relations: ["user", "product"],
			skip,
			take: limit,
			order: { createdAt: "DESC" },
		});

		return {
			reviews: reviews.map((r) => new ReviewRes(r)),
			total,
			page,
			totalPages: Math.ceil(total / limit),
		};
	}

	/**
	 * ADMIN: Duyệt/từ chối review
	 */
	async adminReviewAction(reviewId: string, adminId: string, data: AdminReviewActionReq): Promise<ReviewRes> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
			relations: ["user", "product"],
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		review.status = data.status;

		if (data.adminResponse) {
			review.adminResponse = data.adminResponse;
			review.adminResponseAt = new Date();
		}

		await this.reviewRepository.save(review);

		return new ReviewRes(review);
	}

	/**
	 * ADMIN: Xóa review
	 */
	async adminDeleteReview(reviewId: string): Promise<void> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		await this.reviewRepository.remove(review);
	}

	/**
	 * Like/Unlike review
	 */
	async likeReview(reviewId: string, action: "like" | "dislike" | "remove"): Promise<ReviewRes> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
			relations: ["user", "product"],
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		if (action === "like") {
			review.likeCount += 1;
		} else if (action === "dislike") {
			review.dislikeCount += 1;
		} else if (action === "remove") {
			// Logic để remove like/dislike (cần thêm bảng ReviewLikes để track chính xác)
			// Tạm thời giảm 1
			if (review.likeCount > 0) review.likeCount -= 1;
		}

		await this.reviewRepository.save(review);

		return new ReviewRes(review);
	}

	// ==================== PRIVATE METHODS ====================

	/**
	 * Kiểm tra user đã mua sản phẩm chưa
	 */
	private async checkUserPurchasedProduct(userId: string, productId: string): Promise<boolean> {
		const orderItem = await this.orderItemRepository
			.createQueryBuilder("orderItem")
			.innerJoin("orderItem.order", "order")
			.where("order.userId = :userId", { userId })
			.andWhere("orderItem.productId = :productId", { productId })
			.andWhere("order.paymentStatus = :paymentStatus", { paymentStatus: PaymentStatus.COMPLETED })
			.getOne();

		return !!orderItem;
	}

	/**
	 * Validate review data
	 */
	private validateReviewData(data: Partial<CreateReviewReq>): void {
		// Rating phải từ 1-5
		if (data.rating && (data.rating < 1 || data.rating > 5)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Rating phải từ 1-5 sao");
		}

		// Title tối thiểu 5 ký tự nếu có
		if (data.title && data.title.trim().length < 5) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tiêu đề phải có ít nhất 5 ký tự");
		}

		// Comment tối thiểu 10 ký tự nếu có
		if (data.comment && data.comment.trim().length < 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Nhận xét phải có ít nhất 10 ký tự");
		}

		// Phải có ít nhất title hoặc comment
		if (!data.title && !data.comment) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Vui lòng nhập tiêu đề hoặc nhận xét");
		}

		// Validate images URLs
		if (data.images && data.images.length > 0) {
			for (const img of data.images) {
				if (!this.isValidUrl(img)) {
					throw new ApiException(ErrorCode.BAD_REQUEST, `URL hình ảnh không hợp lệ: ${img}`);
				}
			}
			if (data.images.length > 5) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Tối đa 5 hình ảnh");
			}
		}

		// Validate pros/cons
		if (data.pros && data.pros.length > 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tối đa 10 ưu điểm");
		}
		if (data.cons && data.cons.length > 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tối đa 10 nhược điểm");
		}
	}

	/**
	 * Validate URL
	 */
	private isValidUrl(url: string): boolean {
		try {
			new URL(url);
			return true;
		} catch {
			return false;
		}
	}
}
