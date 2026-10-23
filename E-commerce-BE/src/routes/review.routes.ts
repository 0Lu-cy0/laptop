import { Router } from "express";
import ReviewController from "../controllers/review.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";

const router = Router();
const reviewController = new ReviewController();


router.post("/", authMiddleware, reviewController.createReview);

router.put("/:id", authMiddleware, reviewController.updateReview);

router.delete("/:id", authMiddleware, reviewController.deleteReview);

router.get("/my", authMiddleware, reviewController.getMyReviews);

router.get("/products-to-review", authMiddleware, reviewController.getProductsToReview);

router.post("/:id/like", authMiddleware, reviewController.likeReview);


router.get("/product/:productId", reviewController.getProductReviews);

router.get("/product/:productId/stats", reviewController.getProductReviewStats);


router.get("/admin/all", authMiddleware, adminMiddleware, reviewController.getAllReviews);

router.put("/admin/:id/action", authMiddleware, adminMiddleware, reviewController.adminReviewAction);

router.delete("/admin/:id", authMiddleware, adminMiddleware, reviewController.adminDeleteReview);

export default router;
