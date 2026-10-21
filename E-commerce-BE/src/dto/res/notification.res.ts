import { NotificationType, NotificationPriority } from "../../entities/Notification";

export class NotificationRes {
	id: string;
	title: string;
	message: string;
	type: NotificationType;
	priority: NotificationPriority;
	isRead: boolean;
	readAt?: Date;
	data?: any;
	actionUrl?: string;
	imageUrl?: string;
	userId: string;
	isGlobal: boolean;
	expiresAt?: Date;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export class NotificationListRes {
	notifications: NotificationRes[];
	pagination: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
	unreadCount: number;
}

export class NotificationStatsRes {
	totalNotifications: number;
	unreadCount: number;
	readCount: number;
	byType: {
		[key in NotificationType]: number;
	};
	byPriority: {
		[key in NotificationPriority]: number;
	};
}
