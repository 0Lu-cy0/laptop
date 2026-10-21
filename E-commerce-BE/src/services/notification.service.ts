import { Repository } from "typeorm";
import { AppDataSource } from "../config/database";
import { Notification, NotificationType, NotificationPriority } from "../entities/Notification";
import { User } from "../entities/User";
import { CreateNotificationDto, UpdateNotificationDto, SendBulkNotificationDto } from "../dto/req/notification.req";
import { NotificationRes, NotificationListRes, NotificationStatsRes } from "../dto/res/notification.res";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export class NotificationService {
	private notificationRepository: Repository<Notification>;
	private userRepository: Repository<User>;

	constructor() {
		this.notificationRepository = AppDataSource.getRepository(Notification);
		this.userRepository = AppDataSource.getRepository(User);
	}

	// Tạo notification cho 1 user cụ thể
	async createNotification(data: CreateNotificationDto): Promise<NotificationRes> {
		if (!data.isGlobal && !data.userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "UserId is required for non-global notifications");
		}

		if (data.userId) {
			const user = await this.userRepository.findOne({ where: { id: data.userId } });
			if (!user) {
				throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
			}
		}

		const notification = this.notificationRepository.create({
			...data,
			type: data.type || NotificationType.SYSTEM,
			priority: data.priority || NotificationPriority.NORMAL,
			expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
		});

		const savedNotification = await this.notificationRepository.save(notification);
		return this.mapToNotificationRes(savedNotification);
	}

	// Gửi notification cho nhiều users hoặc tất cả users
	async sendBulkNotification(data: SendBulkNotificationDto): Promise<{ success: number; failed: number }> {
		let targetUsers: User[] = [];

		if (!data.userIds || data.userIds.length === 0) {
			// Gửi cho tất cả users active
			targetUsers = await this.userRepository.find({
				where: { accountStatus: "ACTIVE" as any },
				select: ["id"],
			});
		} else {
			// Gửi cho users cụ thể
			targetUsers = await this.userRepository.find({
				where: { id: data.userIds as any }, // TypeORM In operator
				select: ["id"],
			});
		}

		const notifications = targetUsers.map((user) =>
			this.notificationRepository.create({
				title: data.title,
				message: data.message,
				type: data.type || NotificationType.SYSTEM,
				priority: data.priority || NotificationPriority.NORMAL,
				data: data.data,
				actionUrl: data.actionUrl,
				imageUrl: data.imageUrl,
				userId: user.id,
				isGlobal: false,
				expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
			}),
		);

		try {
			await this.notificationRepository.save(notifications);
			return { success: notifications.length, failed: 0 };
		} catch (error) {
			return { success: 0, failed: notifications.length };
		}
	}

	// Lấy notifications của user với phân trang
	async getUserNotifications(
		userId: string,
		page: number = 1,
		limit: number = 20,
		unreadOnly: boolean = false,
	): Promise<NotificationListRes> {
		const skip = (page - 1) * limit;

		const whereCondition: any = {
			userId,
			isActive: true,
			...(unreadOnly && { isRead: false }),
		};

		// Loại bỏ expired notifications
		const now = new Date();
		const queryBuilder = this.notificationRepository
			.createQueryBuilder("notification")
			.where("notification.userId = :userId", { userId })
			.andWhere("notification.isActive = :isActive", { isActive: true })
			.andWhere("(notification.expiresAt IS NULL OR notification.expiresAt > :now)", { now });

		if (unreadOnly) {
			queryBuilder.andWhere("notification.isRead = :isRead", { isRead: false });
		}

		const [notifications, total] = await queryBuilder
			.orderBy("notification.priority", "DESC")
			.addOrderBy("notification.createdAt", "DESC")
			.skip(skip)
			.take(limit)
			.getManyAndCount();

		const unreadCount = await this.notificationRepository.count({
			where: {
				userId,
				isRead: false,
				isActive: true,
			},
		});

		return {
			notifications: notifications.map((n) => this.mapToNotificationRes(n)),
			pagination: {
				page,
				limit,
				total,
				totalPages: Math.ceil(total / limit),
			},
			unreadCount,
		};
	}

	// Đánh dấu notification đã đọc
	async markAsRead(notificationId: string, userId: string): Promise<NotificationRes> {
		const notification = await this.notificationRepository.findOne({
			where: { id: notificationId, userId },
		});

		if (!notification) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Notification not found");
		}

		if (!notification.isRead) {
			notification.isRead = true;
			notification.readAt = new Date();
			await this.notificationRepository.save(notification);
		}

		return this.mapToNotificationRes(notification);
	}

	// Đánh dấu tất cả notifications đã đọc
	async markAllAsRead(userId: string): Promise<{ updated: number }> {
		const result = await this.notificationRepository.update(
			{ userId, isRead: false },
			{ isRead: true, readAt: new Date() },
		);

		return { updated: result.affected || 0 };
	}

	// Xóa notification
	async deleteNotification(notificationId: string, userId: string): Promise<void> {
		const notification = await this.notificationRepository.findOne({
			where: { id: notificationId, userId },
		});

		if (!notification) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Notification not found");
		}

		await this.notificationRepository.remove(notification);
	}

	// Xóa tất cả notifications đã đọc của user
	async deleteAllRead(userId: string): Promise<{ deleted: number }> {
		const notifications = await this.notificationRepository.find({
			where: { userId, isRead: true },
		});

		await this.notificationRepository.remove(notifications);
		return { deleted: notifications.length };
	}

	// Lấy thống kê notifications của user
	async getUserNotificationStats(userId: string): Promise<NotificationStatsRes> {
		const total = await this.notificationRepository.count({
			where: { userId, isActive: true },
		});

		const unread = await this.notificationRepository.count({
			where: { userId, isRead: false, isActive: true },
		});

		// Count by type
		const byTypeQuery = await this.notificationRepository
			.createQueryBuilder("notification")
			.select("notification.type", "type")
			.addSelect("COUNT(*)", "count")
			.where("notification.userId = :userId", { userId })
			.andWhere("notification.isActive = :isActive", { isActive: true })
			.groupBy("notification.type")
			.getRawMany();

		const byType = {} as any;
		Object.values(NotificationType).forEach((type) => {
			byType[type] = 0;
		});
		byTypeQuery.forEach((item) => {
			byType[item.type] = parseInt(item.count);
		});

		// Count by priority
		const byPriorityQuery = await this.notificationRepository
			.createQueryBuilder("notification")
			.select("notification.priority", "priority")
			.addSelect("COUNT(*)", "count")
			.where("notification.userId = :userId", { userId })
			.andWhere("notification.isActive = :isActive", { isActive: true })
			.groupBy("notification.priority")
			.getRawMany();

		const byPriority = {} as any;
		Object.values(NotificationPriority).forEach((priority) => {
			byPriority[priority] = 0;
		});
		byPriorityQuery.forEach((item) => {
			byPriority[item.priority] = parseInt(item.count);
		});

		return {
			totalNotifications: total,
			unreadCount: unread,
			readCount: total - unread,
			byType,
			byPriority,
		};
	}

	// ADMIN METHODS

	// Lấy tất cả notifications (Admin)
	async getAllNotifications(
		page: number = 1,
		limit: number = 50,
		type?: NotificationType,
		priority?: NotificationPriority,
		isRead?: boolean,
	): Promise<NotificationListRes> {
		const skip = (page - 1) * limit;

		const queryBuilder = this.notificationRepository
			.createQueryBuilder("notification")
			.leftJoinAndSelect("notification.user", "user")
			.where("notification.isActive = :isActive", { isActive: true });

		if (type) {
			queryBuilder.andWhere("notification.type = :type", { type });
		}

		if (priority) {
			queryBuilder.andWhere("notification.priority = :priority", { priority });
		}

		if (isRead !== undefined) {
			queryBuilder.andWhere("notification.isRead = :isRead", { isRead });
		}

		const [notifications, total] = await queryBuilder
			.orderBy("notification.createdAt", "DESC")
			.skip(skip)
			.take(limit)
			.getManyAndCount();

		return {
			notifications: notifications.map((n) => this.mapToNotificationRes(n)),
			pagination: {
				page,
				limit,
				total,
				totalPages: Math.ceil(total / limit),
			},
			unreadCount: 0, // Not applicable for admin view
		};
	}

	// Cập nhật notification (Admin)
	async updateNotification(notificationId: string, data: UpdateNotificationDto): Promise<NotificationRes> {
		const notification = await this.notificationRepository.findOne({
			where: { id: notificationId },
		});

		if (!notification) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Notification not found");
		}

		Object.assign(notification, {
			...data,
			...(data.expiresAt && { expiresAt: new Date(data.expiresAt) }),
		});

		const updatedNotification = await this.notificationRepository.save(notification);
		return this.mapToNotificationRes(updatedNotification);
	}

	// Xóa notification (Admin)
	async deleteNotificationAdmin(notificationId: string): Promise<void> {
		const notification = await this.notificationRepository.findOne({
			where: { id: notificationId },
		});

		if (!notification) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Notification not found");
		}

		await this.notificationRepository.remove(notification);
	}

	// Helper method để map entity sang response
	private mapToNotificationRes(notification: Notification): NotificationRes {
		return {
			id: notification.id,
			title: notification.title,
			message: notification.message,
			type: notification.type,
			priority: notification.priority,
			isRead: notification.isRead,
			readAt: notification.readAt,
			data: notification.data,
			actionUrl: notification.actionUrl,
			imageUrl: notification.imageUrl,
			userId: notification.userId,
			isGlobal: notification.isGlobal,
			expiresAt: notification.expiresAt,
			isActive: notification.isActive,
			createdAt: notification.createdAt,
			updatedAt: notification.updatedAt,
		};
	}

	// Utility methods for common notification types

	// Tạo notification khi có order mới
	async createOrderNotification(
		userId: string,
		orderNumber: string,
		type: NotificationType,
		customMessage?: string,
	): Promise<NotificationRes> {
		const messages = {
			[NotificationType.ORDER_CREATED]: `Đơn hàng #${orderNumber} đã được tạo thành công`,
			[NotificationType.ORDER_CONFIRMED]: `Đơn hàng #${orderNumber} đã được xác nhận`,
			[NotificationType.ORDER_SHIPPED]: `Đơn hàng #${orderNumber} đang được giao`,
			[NotificationType.ORDER_DELIVERED]: `Đơn hàng #${orderNumber} đã được giao thành công`,
			[NotificationType.ORDER_CANCELLED]: `Đơn hàng #${orderNumber} đã bị hủy`,
		};

		return this.createNotification({
			title: "Cập nhật đơn hàng",
			message: customMessage || messages[type] || "Có cập nhật về đơn hàng của bạn",
			type,
			priority: NotificationPriority.HIGH,
			userId,
			data: { orderNumber },
			actionUrl: `/orders/${orderNumber}`,
		});
	}

	// Tạo notification khi thanh toán
	async createPaymentNotification(
		userId: string,
		orderNumber: string,
		isSuccess: boolean,
		amount?: number,
	): Promise<NotificationRes> {
		return this.createNotification({
			title: isSuccess ? "Thanh toán thành công" : "Thanh toán thất bại",
			message: isSuccess
				? `Thanh toán cho đơn hàng #${orderNumber} đã thành công${
						amount ? ` (${amount.toLocaleString("vi-VN")}₫)` : ""
				  }`
				: `Thanh toán cho đơn hàng #${orderNumber} thất bại. Vui lòng thử lại.`,
			type: isSuccess ? NotificationType.PAYMENT_SUCCESS : NotificationType.PAYMENT_FAILED,
			priority: NotificationPriority.HIGH,
			userId,
			data: { orderNumber, amount },
			actionUrl: `/orders/${orderNumber}`,
		});
	}

	// Tạo notification chào mừng user mới
	async createWelcomeNotification(userId: string, userName: string): Promise<NotificationRes> {
		return this.createNotification({
			title: "Chào mừng bạn đến với cửa hàng!",
			message: `Xin chào ${userName}! Cảm ơn bạn đã đăng ký tài khoản. Hãy khám phá những sản phẩm tuyệt vời của chúng tôi.`,
			type: NotificationType.WELCOME,
			priority: NotificationPriority.NORMAL,
			userId,
			actionUrl: "/products",
		});
	}
}

// Export singleton instance
export const notificationService = new NotificationService();
