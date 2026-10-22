import express from "express";
import { AuthRouter } from "./auth.router";
import { Users } from "./users.router";
import productRoutes from "./product.routes";
import categoryRoutes from "./category.routes";
import brandRoutes from "./brand.routes";
import cartRoutes from "./cart.routes";
import wishlistRoutes from "./wishlist.routes";
import orderRoutes from "./order.routes";
import paymentRoutes from "./payment.routes";
import bannerRoutes from "./banner.routes";
import notificationRoutes from "./notification.routes";
import shippingRoutes from "./shipping.routes";
import storeLocationRoutes from "./store-location.routes";
import reviewRoutes from "./review.routes";

const router = express.Router();

router.use("/auth/v1", AuthRouter);

router.use("/users", Users);

router.use("/products", productRoutes);
router.use("/categories", categoryRoutes);
router.use("/brands", brandRoutes);
router.use("/cart", cartRoutes);
router.use("/wishlist", wishlistRoutes);
router.use("/orders", orderRoutes);
router.use("/payment", paymentRoutes);
router.use("/banners", bannerRoutes);
router.use("/coupons", require("./coupon.routes").default);
router.use("/notifications", notificationRoutes);
router.use("/shipping", shippingRoutes);
router.use("/store-locations", storeLocationRoutes);
router.use("/reviews", reviewRoutes);

export default router;
