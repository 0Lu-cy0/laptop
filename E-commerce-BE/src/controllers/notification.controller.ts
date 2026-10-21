import { Request, Response } from "express";
import { notificationService } from "../services/notification.service";
import { CreateNotificationDto, UpdateNotificationDto, SendBulkNotificationDto } from "../dto/req/notification.req";
import ApiResponse from "../dto/res/api.response";
import asyncHandler from "../utils/asyncHandler";

// CLIENT ENDPOINTS

// Lấy notifications của user hiện tại
export const getMyNotifications = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	const { page = 1, limit = 20, unreadOnly = false } = req.query;

	const result = await notificationService.getUserNotifications(
		userId,
		parseInt(page as string),
		parseInt(limit as string),
		unreadOnly === "true",
	);

	return res.json(ApiResponse.success(result, "Notifications retrieved successfully"));
});

// Đánh dấu notification đã đọc
export const markNotificationAsRead = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const userId = (req as any).user?.userId;

	const notification = await notificationService.markAsRead(notificationId, userId);

	return res.json(ApiResponse.success(notification, "Notification marked as read"));
});

// Đánh dấu tất cả notifications đã đọc
export const markAllNotificationsAsRead = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const result = await notificationService.markAllAsRead(userId);

	return res.json(ApiResponse.success(result, "All notifications marked as read"));
});

// Xóa notification
export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const userId = (req as any).user?.userId;

	await notificationService.deleteNotification(notificationId, userId);

	return res.json(ApiResponse.success(null, "Notification deleted successfully"));
});

// Xóa tất cả notifications đã đọc
export const deleteAllReadNotifications = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const result = await notificationService.deleteAllRead(userId);

	return res.json(ApiResponse.success(result, "All read notifications deleted"));
});

// Lấy thống kê notifications của user
export const getMyNotificationStats = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const stats = await notificationService.getUserNotificationStats(userId);

	return res.json(ApiResponse.success(stats, "Notification stats retrieved successfully"));
});

// ADMIN ENDPOINTS

// Tạo notification (Admin)
export const createNotification = asyncHandler(async (req: Request, res: Response) => {
	const data: CreateNotificationDto = req.body;

	const notification = await notificationService.createNotification(data);

	return res.status(201).json(ApiResponse.success(notification, "Notification created successfully"));
});

// Gửi notification cho nhiều users (Admin)
export const sendBulkNotification = asyncHandler(async (req: Request, res: Response) => {
	const data: SendBulkNotificationDto = req.body;

	const result = await notificationService.sendBulkNotification(data);

	return res.json(ApiResponse.success(result, "Bulk notification sent successfully"));
});

// Lấy tất cả notifications (Admin)
export const getAllNotifications = asyncHandler(async (req: Request, res: Response) => {
	const { page = 1, limit = 50, type, priority, isRead } = req.query;

	const result = await notificationService.getAllNotifications(
		parseInt(page as string),
		parseInt(limit as string),
		type as any,
		priority as any,
		isRead ? isRead === "true" : undefined,
	);

	return res.json(ApiResponse.success(result, "All notifications retrieved successfully"));
});

// Cập nhật notification (Admin)
export const updateNotification = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const data: UpdateNotificationDto = req.body;

	const notification = await notificationService.updateNotification(notificationId, data);

	return res.json(ApiResponse.success(notification, "Notification updated successfully"));
});

// Xóa notification (Admin)
export const deleteNotificationAdmin = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;

	await notificationService.deleteNotificationAdmin(notificationId);

	return res.json(ApiResponse.success(null, "Notification deleted successfully"));
});
