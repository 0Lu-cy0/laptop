import { Router } from "express";
import { CouponController } from "../controllers/coupon.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware, authOptionalMiddleware } from "../middleware/auth.middleware";

const router = Router();
const couponController = new CouponController();


router.get("/available", couponController.getAvailableCoupons);

router.get("/", couponController.getAllCoupons);

router.get("/validate", asyncHandler(couponController.validateCoupon));
router.get("/:id", couponController.getCouponById);

router.post("/", authMiddleware, couponController.createCoupon);

router.put("/:id", authMiddleware, couponController.updateCoupon);

router.delete("/:id", authMiddleware, couponController.deleteCoupon);



router.post("/apply/:code", authMiddleware, asyncHandler(couponController.applyCoupon));

router.post("/remove", authMiddleware, asyncHandler(couponController.removeCoupon));

router.post("/suggestions", authOptionalMiddleware, asyncHandler(couponController.getSuggestedCoupons));

export default router;
