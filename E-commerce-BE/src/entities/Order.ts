import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn, OneToMany, OneToOne } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { OrderItem } from "./OrderItem";
import { Payment } from "./Payment";
import { PaymentStatus as CommonPaymentStatus } from "../common/PaymentStatus";
import { Coupon } from "./Coupon";

export enum OrderStatus {
	PENDING = "PENDING",
	CONFIRMED = "CONFIRMED",
	PROCESSING = "PROCESSING",
	SHIPPED = "SHIPPED",
	DELIVERED = "DELIVERED",
	CANCELLED = "CANCELLED",
}

export enum PaymentMethod {
	COD = "COD",
	BANK_TRANSFER = "BANK_TRANSFER",
	CREDIT_CARD = "CREDIT_CARD",
	E_WALLET = "E_WALLET",
	MOMO = "MOMO",
}

@Entity("orders")
export class Order extends AbstractEntity {
	@Column({ type: "varchar", length: 50, unique: true })
	orderNumber!: string;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	subtotalAmount!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	shippingFee!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	taxAmount!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	discountAmount!: number;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	totalAmount!: number;

	@Column({ type: "int" })
	totalItems!: number;

	@Column({ type: "enum", enum: OrderStatus, default: OrderStatus.PENDING })
	status!: OrderStatus;

	@Column({ type: "enum", enum: PaymentMethod })
	paymentMethod!: PaymentMethod;

	@Column({ type: "enum", enum: CommonPaymentStatus, default: CommonPaymentStatus.PENDING })
	paymentStatus!: CommonPaymentStatus;

	@Column({ type: "varchar", length: 255, nullable: true })
	paymentTransactionId?: string;

	@Column({ type: "varchar", length: 255 })
	shippingAddress!: string;

	@Column({ type: "varchar", length: 100 })
	shippingWard!: string;

	// Cấp huyện đã bãi bỏ từ 01/07/2025 (cơ cấu 2 cấp, khớp Address.district
	// sau cụm G1): cột giữ lại dạng nullable cho snapshot của địa chỉ legacy,
	// đơn tạo từ địa chỉ kiểu G1 (không còn district) lưu NULL.
	@Column({ type: "varchar", length: 100, nullable: true })
	shippingDistrict?: string;

	@Column({ type: "varchar", length: 100 })
	shippingCity!: string;

	@Column({ type: "varchar", length: 20 })
	shippingPhone!: string;

	@Column({ type: "varchar", length: 255 })
	customerName!: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	customerEmail?: string;

	@Column({ type: "text", nullable: true })
	notes?: string;

	@Column({ type: "text", nullable: true })
	adminNotes?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	pendingCouponCode?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	trackingNumber?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	shippingProvider?: string;

	@Column({ type: "timestamp", nullable: true })
	confirmedAt?: Date;

	@Column({ type: "timestamp", nullable: true })
	shippedAt?: Date;

	@Column({ type: "timestamp", nullable: true })
	deliveredAt?: Date;

	@Column({ type: "timestamp", nullable: true })
	cancelledAt?: Date;

	@Column({ type: "text", nullable: true })
	cancelReason?: string;

	@Column({ type: "boolean", default: false })
	emailSent!: boolean;

	@Column({ type: "timestamp", nullable: true })
	emailSentAt?: Date;

	@ManyToOne(() => User, (user) => user.orders)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@OneToMany(() => OrderItem, (orderItem) => orderItem.order, { cascade: true })
	items!: OrderItem[];

	@OneToOne(() => Payment, (payment) => payment.order, { cascade: true, nullable: true })
	payment?: Payment;

	@ManyToOne(() => Coupon, { nullable: true })
	@JoinColumn({ name: "couponId" })
	coupon?: Coupon;

	@Column({ type: "uuid", nullable: true })
	couponId?: string;
}
