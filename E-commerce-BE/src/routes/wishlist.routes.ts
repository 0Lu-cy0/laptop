import { Router } from "express";
import * as wishlistController from "../controllers/wishlist.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

router.use(authMiddleware);
router.use(checkUserActiveStatus);

router.get("/", asyncHandler(wishlistController.getMyWishlist));

router.post("/", asyncHandler(wishlistController.addToWishlist));

router.delete("/:productId", asyncHandler(wishlistController.removeFromWishlist));

export default router;
