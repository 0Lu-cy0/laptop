import { Router } from "express";
import * as storeLocationController from "../controllers/store-location.controller";
import asyncHandler from "../utils/asyncHandler";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";

const router = Router();



router.get("/", asyncHandler(storeLocationController.getAllStoreLocations));

router.get("/main", asyncHandler(storeLocationController.getMainStoreLocation));


router.get(
	"/admin/all",
	authMiddleware,
	adminMiddleware,
	asyncHandler(storeLocationController.getAllStoreLocationsAdmin),
);

router.post("/admin", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.createStoreLocation));

router.get("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.getStoreLocationById));

router.put("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.updateStoreLocation));

router.delete("/admin/:id", authMiddleware, adminMiddleware, asyncHandler(storeLocationController.deleteStoreLocation));

export default router;
