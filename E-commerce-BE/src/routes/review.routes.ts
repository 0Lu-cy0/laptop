import { Router } from "express";
import ReviewController from "../controllers/review.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";

const router = Router();
const reviewController = new ReviewController();

// ==================== USER ROUTES ====================

// Tạo review mới (yêu cầu đăng nhập)
router.post("/", authMiddleware, reviewController.createReview);

// Cập nhật review của user
router.put("/:id", authMiddleware, reviewController.updateReview);

// Xóa review của user
router.delete("/:id", authMiddleware, reviewController.deleteReview);

// Lấy reviews của user hiện tại
router.get("/my", authMiddleware, reviewController.getMyReviews);

// Lấy sản phẩm user đã mua nhưng chưa review
router.get("/products-to-review", authMiddleware, reviewController.getProductsToReview);

// Like/unlike review
router.post("/:id/like", reviewController.likeReview);

// ==================== PUBLIC ROUTES ====================

// Lấy reviews của sản phẩm (không cần đăng nhập)
router.get("/product/:productId", reviewController.getProductReviews);

// Lấy thống kê reviews của sản phẩm
router.get("/product/:productId/stats", reviewController.getProductReviewStats);

// ==================== ADMIN ROUTES ====================

// Lấy tất cả reviews (admin)
router.get("/admin/all", authMiddleware, adminMiddleware, reviewController.getAllReviews);

// Duyệt/từ chối review (admin)
router.put("/admin/:id/action", authMiddleware, adminMiddleware, reviewController.adminReviewAction);

// Xóa review (admin)
router.delete("/admin/:id", authMiddleware, adminMiddleware, reviewController.adminDeleteReview);

export default router;
