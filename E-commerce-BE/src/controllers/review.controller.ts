import { Request, Response, NextFunction } from "express";
import { ReviewService } from "../services/review.service";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { ReviewStatus } from "../entities/Review";
import ApiResponse from "../dto/res/api.response";

class ReviewController {
	private reviewService = new ReviewService();

	/**
	 * POST /api/reviews - Tạo review mới
	 */
	createReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			const review = await this.reviewService.createReview(userId, req.body);

			res.status(201).json(ApiResponse.success(review, "Tạo đánh giá thành công. Đang chờ duyệt."));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * PUT /api/reviews/:id - Cập nhật review của user
	 */
	updateReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;
			const { id } = req.params;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			const review = await this.reviewService.updateReview(userId, id, req.body);

			res.json(ApiResponse.success(review, "Cập nhật đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * DELETE /api/reviews/:id - Xóa review của user
	 */
	deleteReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;
			const { id } = req.params;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			await this.reviewService.deleteReview(userId, id);

			res.json(ApiResponse.success(null, "Xóa đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * GET /api/reviews/my - Lấy reviews của user hiện tại
	 */
	getMyReviews = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;
			const page = parseInt(req.query.page as string) || 1;
			const limit = parseInt(req.query.limit as string) || 10;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			const result = await this.reviewService.getMyReviews(userId, page, limit);

			res.json(ApiResponse.success(result, "Lấy danh sách đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * GET /api/reviews/products-to-review - Lấy sản phẩm user đã mua nhưng chưa review
	 */
	getProductsToReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			const products = await this.reviewService.getProductsToReview(userId);

			res.json(ApiResponse.success(products, "Lấy danh sách sản phẩm chưa đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * GET /api/reviews/product/:productId - Lấy reviews của sản phẩm (public)
	 */
	getProductReviews = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const { productId } = req.params;
			const page = parseInt(req.query.page as string) || 1;
			const limit = parseInt(req.query.limit as string) || 10;
			const rating = req.query.rating ? parseInt(req.query.rating as string) : undefined;
			const sortBy = (req.query.sortBy as any) || "newest";

			const result = await this.reviewService.getProductReviews(productId, page, limit, rating, sortBy);

			res.json(ApiResponse.success(result, "Lấy đánh giá sản phẩm thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * GET /api/reviews/product/:productId/stats - Lấy thống kê reviews của sản phẩm
	 */
	getProductReviewStats = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const { productId } = req.params;
			const stats = await this.reviewService.getProductReviewStats(productId);

			res.json(ApiResponse.success(stats, "Lấy thống kê đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * POST /api/reviews/:id/like - Like/unlike review
	 */
	likeReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const { id } = req.params;
			const { action } = req.body;

			if (!action || !["like", "dislike", "remove"].includes(action)) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Action không hợp lệ");
			}

			const review = await this.reviewService.likeReview(id, action);

			res.json(ApiResponse.success(review, "Thao tác thành công"));
		} catch (error) {
			next(error);
		}
	};

	// ==================== ADMIN ENDPOINTS ====================

	/**
	 * GET /api/admin/reviews - Lấy tất cả reviews (admin)
	 */
	getAllReviews = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const page = parseInt(req.query.page as string) || 1;
			const limit = parseInt(req.query.limit as string) || 20;
			const status = req.query.status as ReviewStatus | undefined;
			const productId = req.query.productId as string | undefined;

			const result = await this.reviewService.getAllReviews(page, limit, status, productId);

			res.json(ApiResponse.success(result, "Lấy danh sách đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * PUT /api/admin/reviews/:id/action - Duyệt/từ chối review (admin)
	 */
	adminReviewAction = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const adminId = userToken?.userId || userToken?.id;
			const { id } = req.params;
			const { status, adminResponse } = req.body;

			if (!adminId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			if (!status || !["PENDING", "APPROVED", "REJECTED"].includes(status)) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Status không hợp lệ");
			}

			const review = await this.reviewService.adminReviewAction(id, adminId, { status, adminResponse });

			res.json(ApiResponse.success(review, "Cập nhật trạng thái đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	/**
	 * DELETE /api/admin/reviews/:id - Xóa review (admin)
	 */
	adminDeleteReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const { id } = req.params;

			await this.reviewService.adminDeleteReview(id);

			res.json(ApiResponse.success(null, "Xóa đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};
}

export default ReviewController;
