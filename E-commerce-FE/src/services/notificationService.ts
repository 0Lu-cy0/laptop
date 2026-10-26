import api from "./api";

export interface NotificationItem {
	id: string;
	title: string;
	message: string;
	type: string;
	priority: string;
	isRead: boolean;
	readAt?: string | null;
	data?: Record<string, any> | null;
	actionUrl?: string | null;
	imageUrl?: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface NotificationListResult {
	notifications: NotificationItem[];
	pagination: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
	unreadCount: number;
}

export interface NotificationStats {
	totalNotifications: number;
	unreadCount: number;
	readCount: number;
	byType: Record<string, number>;
	byPriority: Record<string, number>;
}

class NotificationService {
	async getNotifications(page: number = 1, limit: number = 10): Promise<NotificationListResult> {
		const response = await api.get("/notifications", { params: { page, limit } });
		return response.data.data;
	}

	async getStats(): Promise<NotificationStats> {
		const response = await api.get("/notifications/stats");
		return response.data.data;
	}

	async markAsRead(id: string): Promise<NotificationItem> {
		const response = await api.put(`/notifications/${id}/read`, {});
		return response.data.data;
	}

	async markAllAsRead(): Promise<void> {
		await api.put("/notifications/mark-all-read", {});
	}

	async deleteNotification(id: string): Promise<void> {
		await api.delete(`/notifications/${id}`);
	}

	async deleteAllRead(): Promise<void> {
		await api.delete("/notifications/delete-all-read");
	}
}

export const notificationService = new NotificationService();
