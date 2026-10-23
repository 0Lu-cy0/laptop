import { AppDataSource } from "../config/database";
import { Review, ReviewStatus } from "../entities/Review";
import { Product } from "../entities/Product";
import { User } from "../entities/User";
import { Order, OrderStatus } from "../entities/Order";
import { ReviewLike, ReviewReaction } from "../entities/ReviewLike";
import { OrderItem } from "../entities/OrderItem";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { CreateReviewReq, UpdateReviewReq, AdminReviewActionReq } from "../dto/req/review.req";
import { ReviewRes, ReviewStatsRes } from "../dto/res/review.res";
import { Not, In } from "typeorm";

export class ReviewService {
	private reviewRepository = AppDataSource.getRepository(Review);
	private productRepository = AppDataSource.getRepository(Product);
	private userRepository = AppDataSource.getRepository(User);
	private orderRepository = AppDataSource.getRepository(Order);
	private orderItemRepository = AppDataSource.getRepository(OrderItem);
	private reviewLikeRepository = AppDataSource.getRepository(ReviewLike);

	async createReview(userId: string, data: CreateReviewReq): Promise<ReviewRes> {
		const product = await this.productRepository.findOne({
			where: { id: data.productId },
		});
		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Sản phẩm không tồn tại");
		}

		const hasPurchased = await this.checkUserPurchasedProduct(userId, data.productId);

		const existingReview = await this.reviewRepository.findOne({
			where: {
				userId,
				productId: data.productId,
			},
		});
		if (existingReview) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Bạn đã đánh giá sản phẩm này rồi");
		}

		this.validateReviewData(data);

		const review = this.reviewRepository.create({
			...data,
			userId,
			status: ReviewStatus.APPROVED,
			isVerifiedPurchase: hasPurchased,
			likeCount: 0,
			dislikeCount: 0,
		});

		await this.reviewRepository.save(review);

		const savedReview = await this.reviewRepository.findOne({
			where: { id: review.id },
			relations: ["user", "product"],
		});

		if (!savedReview) {
			throw new ApiException(ErrorCode.INTERNAL_ERROR, "Lỗi khi tạo đánh giá");
		}

		return new ReviewRes(savedReview);
	}

	async updateReview(userId: string, reviewId: string, data: UpdateReviewReq): Promise<ReviewRes> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
			relations: ["user", "product"],
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		if (review.userId !== userId) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Bạn không có quyền sửa đánh giá này");
		}

		if (review.status === ReviewStatus.REJECTED) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Không thể sửa đánh giá đã bị từ chối");
		}

		if (data.rating || data.comment || data.title) {
			this.validateReviewData({
				rating: data.rating || review.rating,
				comment: data.comment || review.comment,
				title: data.title || review.title,
			} as CreateReviewReq);
		}

		Object.assign(review, data);

		if (review.status === ReviewStatus.APPROVED) {
			review.status = ReviewStatus.PENDING;
		}

		await this.reviewRepository.save(review);

		return new ReviewRes(review);
	}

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

	async getProductReviews(
		productId: string,
		page: number = 1,
		limit: number = 10,
		rating?: number,
		sortBy: "newest" | "oldest" | "highest" | "lowest" | "helpful" = "newest",
	): Promise<{ reviews: ReviewRes[]; total: number; page: number; totalPages: number }> {
		const skip = (page - 1) * limit;

		const where: any = {
			productId,
			status: ReviewStatus.APPROVED,
		};
		if (rating) {
			where.rating = rating;
		}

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
			averageRating: Math.round(averageRating * 10) / 10,
			ratingDistribution,
			verifiedPurchasePercentage: Math.round(verifiedPurchasePercentage),
		};
	}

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

	async getProductsToReview(
		userId: string,
	): Promise<{ productId: string; productName: string; productImage?: string; orderId: string; orderDate: Date }[]> {
		const orderItems = await this.orderItemRepository
			.createQueryBuilder("orderItem")
			.innerJoin("orderItem.order", "order")
			.innerJoin("orderItem.product", "product")
			.where("order.userId = :userId", { userId })
			.andWhere("order.status = :orderStatus", { orderStatus: OrderStatus.DELIVERED })
			.select([
				"orderItem.productId as productId",
				"product.name as productName",
				"product.thumbnailImage as productImage",
				"order.id as orderId",
				"order.createdAt as orderDate",
			])
			.getRawMany();

		const reviewedProductIds = await this.reviewRepository
			.createQueryBuilder("review")
			.where("review.userId = :userId", { userId })
			.select("review.productId")
			.getRawMany()
			.then((results) => results.map((r) => r.review_productId));

		const productsToReview = orderItems
			.filter((item) => !reviewedProductIds.includes(item.productId))
			.map((item) => ({
				productId: item.productId,
				productName: item.productName,
				productImage: item.productImage,
				orderId: item.orderId,
				orderDate: item.orderDate,
			}));

		const uniqueProducts = Array.from(new Map(productsToReview.map((item) => [item.productId, item])).values());

		return uniqueProducts;
	}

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

	async adminDeleteReview(reviewId: string): Promise<void> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		await this.reviewRepository.remove(review);
	}

	// Per-user reaction semantics (one row per user+review in review_likes):
	//   action "like"/"dislike" sets the caller's reaction to that value;
	//   repeating the same action is an idempotent no-op (count never grows
	//   twice for one user); switching like<->dislike moves the count;
	//   action "remove" clears whatever reaction the caller had (no-op if none).
	// likeCount/dislikeCount on the review are adjusted by deltas so counts
	// accumulated before per-user tracking existed are kept as the baseline.
	async likeReview(
		reviewId: string,
		userId: string,
		action: "like" | "dislike" | "remove",
	): Promise<ReviewRes> {
		const review = await this.reviewRepository.findOne({
			where: { id: reviewId },
			relations: ["user", "product"],
		});
		if (!review) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá");
		}

		const existing = await this.reviewLikeRepository.findOne({
			where: { reviewId, userId },
		});
		const current: ReviewReaction | null = existing?.value ?? null;
		const target: ReviewReaction | null =
			action === "like" ? ReviewReaction.LIKE : action === "dislike" ? ReviewReaction.DISLIKE : null;

		if (current !== target) {
			if (current === ReviewReaction.LIKE) review.likeCount = Math.max(0, review.likeCount - 1);
			if (current === ReviewReaction.DISLIKE) review.dislikeCount = Math.max(0, review.dislikeCount - 1);
			if (target === ReviewReaction.LIKE) review.likeCount += 1;
			if (target === ReviewReaction.DISLIKE) review.dislikeCount += 1;

			if (target === null) {
				if (existing) await this.reviewLikeRepository.remove(existing);
			} else if (existing) {
				existing.value = target;
				await this.reviewLikeRepository.save(existing);
			} else {
				await this.reviewLikeRepository.save(
					this.reviewLikeRepository.create({ reviewId, userId, value: target }),
				);
			}

			await this.reviewRepository.save(review);
		}

		const result = new ReviewRes(review);
		result.userReaction = target;
		return result;
	}


	private async checkUserPurchasedProduct(userId: string, productId: string): Promise<boolean> {
		const orderItem = await this.orderItemRepository
			.createQueryBuilder("orderItem")
			.innerJoin("orderItem.order", "order")
			.where("order.userId = :userId", { userId })
			.andWhere("orderItem.productId = :productId", { productId })
			// M2: nhất quán với cổng viết review (G3) — "đã mua" nghĩa là có
			// đơn DELIVERED chứa sản phẩm, không phụ thuộc paymentStatus.
			.andWhere("order.status = :orderStatus", { orderStatus: OrderStatus.DELIVERED })
			.getOne();

		return !!orderItem;
	}

	private validateReviewData(data: Partial<CreateReviewReq>): void {
		if (data.rating && (data.rating < 1 || data.rating > 5)) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Rating phải từ 1-5 sao");
		}

		if (data.title && data.title.trim().length < 5) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tiêu đề phải có ít nhất 5 ký tự");
		}

		if (data.comment && data.comment.trim().length < 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Nhận xét phải có ít nhất 10 ký tự");
		}

		if (!data.title && !data.comment) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Vui lòng nhập tiêu đề hoặc nhận xét");
		}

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

		if (data.pros && data.pros.length > 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tối đa 10 ưu điểm");
		}
		if (data.cons && data.cons.length > 10) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Tối đa 10 nhược điểm");
		}
	}

	private isValidUrl(url: string): boolean {
		try {
			new URL(url);
			return true;
		} catch {
			return false;
		}
	}
}
