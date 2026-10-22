import { Request, Response } from "express";
import { notificationService } from "../services/notification.service";
import { CreateNotificationDto, UpdateNotificationDto, SendBulkNotificationDto } from "../dto/req/notification.req";
import ApiResponse from "../dto/res/api.response";
import asyncHandler from "../utils/asyncHandler";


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

export const markNotificationAsRead = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const userId = (req as any).user?.userId;

	const notification = await notificationService.markAsRead(notificationId, userId);

	return res.json(ApiResponse.success(notification, "Notification marked as read"));
});

export const markAllNotificationsAsRead = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const result = await notificationService.markAllAsRead(userId);

	return res.json(ApiResponse.success(result, "All notifications marked as read"));
});

export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const userId = (req as any).user?.userId;

	await notificationService.deleteNotification(notificationId, userId);

	return res.json(ApiResponse.success(null, "Notification deleted successfully"));
});

export const deleteAllReadNotifications = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const result = await notificationService.deleteAllRead(userId);

	return res.json(ApiResponse.success(result, "All read notifications deleted"));
});

export const getMyNotificationStats = asyncHandler(async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	const stats = await notificationService.getUserNotificationStats(userId);

	return res.json(ApiResponse.success(stats, "Notification stats retrieved successfully"));
});


export const createNotification = asyncHandler(async (req: Request, res: Response) => {
	const data: CreateNotificationDto = req.body;

	const notification = await notificationService.createNotification(data);

	return res.status(201).json(ApiResponse.success(notification, "Notification created successfully"));
});

export const sendBulkNotification = asyncHandler(async (req: Request, res: Response) => {
	const data: SendBulkNotificationDto = req.body;

	const result = await notificationService.sendBulkNotification(data);

	return res.json(ApiResponse.success(result, "Bulk notification sent successfully"));
});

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

export const updateNotification = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;
	const data: UpdateNotificationDto = req.body;

	const notification = await notificationService.updateNotification(notificationId, data);

	return res.json(ApiResponse.success(notification, "Notification updated successfully"));
});

export const deleteNotificationAdmin = asyncHandler(async (req: Request, res: Response) => {
	const { notificationId } = req.params;

	await notificationService.deleteNotificationAdmin(notificationId);

	return res.json(ApiResponse.success(null, "Notification deleted successfully"));
});
