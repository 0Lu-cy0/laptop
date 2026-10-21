import { NotificationType, NotificationPriority } from "../../entities/Notification";

export class CreateNotificationDto {
	title: string;
	message: string;
	type?: NotificationType;
	priority?: NotificationPriority;
	data?: any;
	actionUrl?: string;
	imageUrl?: string;
	userId?: string;
	isGlobal?: boolean;
	expiresAt?: string;
}

export class UpdateNotificationDto {
	title?: string;
	message?: string;
	type?: NotificationType;
	priority?: NotificationPriority;
	data?: any;
	actionUrl?: string;
	imageUrl?: string;
	isRead?: boolean;
	isActive?: boolean;
	expiresAt?: string;
}

export class SendBulkNotificationDto {
	title: string;
	message: string;
	type?: NotificationType;
	priority?: NotificationPriority;
	data?: any;
	actionUrl?: string;
	imageUrl?: string;
	userIds?: string[]; // Specific users, if empty = all users
	expiresAt?: string;
}
