import { Router } from "express";
import * as notificationController from "../controllers/notification.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { adminMiddleware } from "../middleware/admin.middleware";
import { checkUserActiveStatus } from "../middleware/userStatus.middleware";

const router = Router();

router.use(authMiddleware);

router.use(checkUserActiveStatus);

router.get("/", notificationController.getMyNotifications);

router.put("/:notificationId/read", notificationController.markNotificationAsRead);

router.put("/mark-all-read", notificationController.markAllNotificationsAsRead);

router.delete("/:notificationId", notificationController.deleteNotification);

router.delete("/delete-all-read", notificationController.deleteAllReadNotifications);

router.get("/stats", notificationController.getMyNotificationStats);

router.use((req, res, next) => {
	next();
});

router.post("/admin", adminMiddleware, notificationController.createNotification);

router.post("/admin/bulk-send", adminMiddleware, notificationController.sendBulkNotification);

router.get("/admin/all", adminMiddleware, notificationController.getAllNotifications);

router.put("/admin/:notificationId", adminMiddleware, notificationController.updateNotification);

router.delete("/admin/:notificationId", adminMiddleware, notificationController.deleteNotificationAdmin);

export default router;
