import { Router } from "express";
import { bannerController } from "../controllers/banner.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadFile, handleUploadError } from "../middleware/upload.middleware";

const router = Router();


router.get("/", asyncHandler(bannerController.getAllBanners));

router.get("/:id", asyncHandler(bannerController.getBannerById));

router.post("/", authMiddleware, uploadFile, handleUploadError, asyncHandler(bannerController.createBanner));

router.put("/:id", authMiddleware, uploadFile, handleUploadError, asyncHandler(bannerController.updateBanner));

router.delete("/:id", authMiddleware, asyncHandler(bannerController.deleteBanner));

export default router;
