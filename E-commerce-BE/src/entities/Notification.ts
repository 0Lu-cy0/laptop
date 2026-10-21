import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";

export enum NotificationType {
	ORDER_CREATED = "ORDER_CREATED",
	ORDER_CONFIRMED = "ORDER_CONFIRMED",
	ORDER_SHIPPED = "ORDER_SHIPPED",
	ORDER_DELIVERED = "ORDER_DELIVERED",
	ORDER_CANCELLED = "ORDER_CANCELLED",
	PAYMENT_SUCCESS = "PAYMENT_SUCCESS",
	PAYMENT_FAILED = "PAYMENT_FAILED",
	PROMOTION = "PROMOTION",
	SYSTEM = "SYSTEM",
	WELCOME = "WELCOME",
}

export enum NotificationPriority {
	LOW = "LOW",
	NORMAL = "NORMAL",
	HIGH = "HIGH",
	URGENT = "URGENT",
}

@Entity("notifications")
@Index(["userId", "isRead"])
@Index(["userId", "createdAt"])
export class Notification extends AbstractEntity {
	@Column({ type: "varchar", length: 255 })
	title: string;

	@Column({ type: "text" })
	message: string;

	@Column({
		type: "enum",
		enum: NotificationType,
		default: NotificationType.SYSTEM,
	})
	type: NotificationType;

	@Column({
		type: "enum",
		enum: NotificationPriority,
		default: NotificationPriority.NORMAL,
	})
	priority: NotificationPriority;

	@Column({ type: "boolean", default: false })
	isRead: boolean;

	@Column({ type: "datetime", nullable: true })
	readAt: Date;

	@Column({ type: "json", nullable: true })
	data: any; // Additional data for specific notification types

	@Column({ type: "varchar", length: 255, nullable: true })
	actionUrl: string; // URL to redirect when notification is clicked

	@Column({ type: "varchar", length: 255, nullable: true })
	imageUrl: string; // Optional image for notification

	// User relationship
	@Column()
	userId: string;

	@ManyToOne(() => User, { onDelete: "CASCADE" })
	@JoinColumn({ name: "userId" })
	user: User;

	// For admin notifications (userId will be null)
	@Column({ type: "boolean", default: false })
	isGlobal: boolean; // Global notifications for all users

	@Column({ type: "datetime", nullable: true })
	expiresAt: Date; // When notification expires

	@Column({ type: "boolean", default: true })
	isActive: boolean; // Can be used to soft delete
}
