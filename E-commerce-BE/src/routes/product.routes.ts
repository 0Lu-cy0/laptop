import { Router } from "express";
import * as productController from "../controllers/product.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadMultiple, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

router.get("/", asyncHandler(productController.getAllProducts));

router.get("/featured", asyncHandler(productController.getFeaturedProducts));

router.get("/new-arrivals", asyncHandler(productController.getNewArrivals));

router.get("/best-sellers", asyncHandler(productController.getBestSellers));

router.get("/slug/:slug", asyncHandler(productController.getProductBySlug));

router.get("/:id", asyncHandler(productController.getProductById));

router.post("/", authMiddleware, uploadMultiple, handleUploadError, asyncHandler(productController.createProduct));

router.put("/:id", authMiddleware, uploadMultiple, handleUploadError, asyncHandler(productController.updateProduct));

router.delete("/:id", authMiddleware, asyncHandler(productController.deleteProduct));

router.post(
	"/:id/images",
	authMiddleware,
	uploadMultiple,
	handleUploadError,
	asyncHandler(productController.addProductImages),
);

router.delete("/:id/images/:imageId", authMiddleware, asyncHandler(productController.removeProductImage));

export default router;
