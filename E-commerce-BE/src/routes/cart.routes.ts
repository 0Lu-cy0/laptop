import { Router } from "express";
import * as cartController from "../controllers/cart.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";
import asyncHandler from "../utils/asyncHandler";

const router = Router();

router.use(authMiddleware);
router.use(checkUserActiveStatus);


router.get("/", asyncHandler(cartController.getCart));

router.get("/summary", asyncHandler(cartController.getCartSummary));

router.post("/items", asyncHandler(cartController.addToCart));

router.post("/items/bulk", asyncHandler(cartController.addMultipleToCart));

router.put("/items/:itemId", asyncHandler(cartController.updateCartItem));

router.delete("/items/:itemId", asyncHandler(cartController.removeFromCart));

router.delete("/clear", asyncHandler(cartController.clearCart));

export default router;
