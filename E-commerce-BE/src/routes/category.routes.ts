import { Router } from "express";
import * as categoryController from "../controllers/category.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadSingle, handleUploadError } from "../middleware/upload.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();


router.get("/simple", asyncHandler(categoryController.getSimpleCategories));

router.get("/", asyncHandler(categoryController.getAllCategories));

router.get("/slug/:slug", asyncHandler(categoryController.getCategoryBySlug));

router.get("/:id", asyncHandler(categoryController.getCategoryById));

router.post("/", authMiddleware, uploadSingle, handleUploadError, asyncHandler(categoryController.createCategory));

router.put("/:id", authMiddleware, uploadSingle, handleUploadError, asyncHandler(categoryController.updateCategory));

router.delete("/:id", authMiddleware, asyncHandler(categoryController.deleteCategory));

export default router;
