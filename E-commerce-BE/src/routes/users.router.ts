import { Router } from "express";
import * as userController from "../controllers/user.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { uploadAvatar, handleUploadError } from "../middleware/upload.middleware";
import { stepupGate } from "../middleware/stepupGate";

const router = Router();

router.use(authMiddleware);

router.get("/myprofile", asyncHandler(userController.profile));

router.put("/update-profile", uploadAvatar, handleUploadError, asyncHandler(userController.updateProfile));

router.get("/default-address", asyncHandler(userController.getDefaultAddress));

router.put("/change-password", stepupGate, asyncHandler(userController.changePassword));

router.get("/addresses", asyncHandler(userController.getAddresses));

router.post("/addresses", asyncHandler(userController.addAddress));

router.put("/addresses/:id", asyncHandler(userController.updateAddress));

router.delete("/addresses/:id", asyncHandler(userController.deleteAddress));



router.get("/reviews", asyncHandler(userController.getUserReviews));

router.get("/admin/getAllUsers", asyncHandler(userController.getAllUsers));

router.put("/admin/users/:id/status", asyncHandler(userController.updateUserStatus));
router.put("/admin/users/:id/role", asyncHandler(userController.updateUserRole));

router.get("/avatar/history", asyncHandler(userController.getAvatarHistory));

router.post("/avatar", uploadAvatar, handleUploadError, asyncHandler(userController.uploadAvatar));

router.get("/:id", asyncHandler(userController.getUserById));

export const Users = router;
