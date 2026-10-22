import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadLogo, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";
import { brandController } from "../controllers/brands.controller";

const router = Router();


router.get("/", asyncHandler(brandController.getAllBrands));

router.get("/slug/:slug", asyncHandler(brandController.getBrandBySlug));

router.get("/simple", asyncHandler(brandController.getSimpleBrands));


router.get("/:id", asyncHandler(brandController.getBrandById));

router.post("/", authMiddleware, uploadLogo, handleUploadError, asyncHandler(brandController.createBrand));

router.put("/:id", authMiddleware, uploadLogo, handleUploadError, asyncHandler(brandController.updateBrand));

router.delete("/:id", authMiddleware, asyncHandler(brandController.deleteBrand));

export default router;
