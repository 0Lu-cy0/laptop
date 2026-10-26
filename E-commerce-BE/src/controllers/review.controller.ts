import { Request, Response, NextFunction } from "express";
import { ReviewService } from "../services/review.service";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { ReviewStatus } from "../entities/Review";
import ApiResponse from "../dto/res/api.response";

class ReviewController {
	private reviewService = new ReviewService();

	createReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

		if (req.is("multipart/*")) {
			// Route review không có multer, chỉ nhận URL ảnh qua JSON.
			// Multipart (kể cả kèm file field images) trả 400 rõ ràng
			// thay vì rơi xuống service rồi 500.
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				"Đánh giá chỉ nhận URL hình ảnh qua JSON (trường images), không nhận file đính kèm. Vui lòng gửi đánh giá dạng JSON.",
			);
		}

			const review = await this.reviewService.createReview(userId, req.body);

			res.status(201).json(ApiResponse.success(review, "Tạo đánh giá thành công. Đánh giá của bạn đã được đăng."));
		} catch (error) {
			next(error);
		}
	};

	updateReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;
			const { id } = req.params;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

		if (req.is("multipart/*")) {
			// Route review không có multer, chỉ nhận URL ảnh qua JSON.
			// Multipart (kể cả kèm file field images) trả 400 rõ ràng
			// thay vì rơi xuống service rồi 500.
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				"Đánh giá chỉ nhận URL hình ảnh qua JSON (trường images), không nhận file đính kèm. Vui lòng gửi đánh giá dạng JSON.",
			);
		}

			const review = await this.reviewService.updateReview(userId, id, req.body);

			res.json(ApiResponse.success(review, "Cập nhật đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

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

	getProductReviewStats = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const { productId } = req.params;
			const stats = await this.reviewService.getProductReviewStats(productId);

			res.json(ApiResponse.success(stats, "Lấy thống kê đánh giá thành công"));
		} catch (error) {
			next(error);
		}
	};

	likeReview = async (req: Request, res: Response, next: NextFunction) => {
		try {
			const userToken = (req as any).user;
			const userId = userToken?.userId || userToken?.id;
			const { id } = req.params;

			if (!userId) {
				throw new ApiException(ErrorCode.UNAUTHORIZED, "User not authenticated");
			}

			// Express 5 leaves req.body undefined for body-less requests, so read
			// the action defensively instead of destructuring (was a 500).
			const action = (req.body as any)?.action;

			if (!action || !["like", "dislike", "remove"].includes(action)) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Action không hợp lệ. Chỉ chấp nhận: like, dislike, remove");
			}

			const review = await this.reviewService.likeReview(id, userId, action);

			res.json(ApiResponse.success(review, "Thao tác thành công"));
		} catch (error) {
			next(error);
		}
	};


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
