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
	COD = "COD", // Cash on Delivery
	BANK_TRANSFER = "BANK_TRANSFER",
	CREDIT_CARD = "CREDIT_CARD",
	E_WALLET = "E_WALLET",
	MOMO = "MOMO",
}

@Entity("orders")
export class Order extends AbstractEntity {
	@Column({ type: "varchar", length: 50, unique: true })
	orderNumber!: string; // ORD-20241016-001

	@Column({ type: "decimal", precision: 12, scale: 2 })
	subtotalAmount!: number; // Tổng tiền hàng

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	shippingFee!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	taxAmount!: number; // Thuế

	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	discountAmount!: number;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	totalAmount!: number; // Tổng cuối cùng

	@Column({ type: "int" })
	totalItems!: number; // Tổng số lượng sản phẩm

	@Column({ type: "enum", enum: OrderStatus, default: OrderStatus.PENDING })
	status!: OrderStatus;

	@Column({ type: "enum", enum: PaymentMethod })
	paymentMethod!: PaymentMethod;

	@Column({ type: "enum", enum: CommonPaymentStatus, default: CommonPaymentStatus.PENDING })
	paymentStatus!: CommonPaymentStatus;

	@Column({ type: "varchar", length: 255, nullable: true })
	paymentTransactionId?: string; // ID giao dịch thanh toán

	// Shipping Information
	@Column({ type: "varchar", length: 255 })
	shippingAddress!: string;

	@Column({ type: "varchar", length: 100 })
	shippingWard!: string; // Phường/Xã

	@Column({ type: "varchar", length: 100 })
	shippingDistrict!: string; // Quận/Huyện

	@Column({ type: "varchar", length: 100 })
	shippingCity!: string; // Tỉnh/Thành phố

	@Column({ type: "varchar", length: 20 })
	shippingPhone!: string;

	@Column({ type: "varchar", length: 255 })
	customerName!: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	customerEmail?: string;

	@Column({ type: "text", nullable: true })
	notes?: string; // Ghi chú của khách hàng

	@Column({ type: "text", nullable: true })
	adminNotes?: string; // Ghi chú của admin

	@Column({ type: "varchar", length: 50, nullable: true })
	pendingCouponCode?: string; // Coupon code chờ xử lý (chỉ apply sau khi payment thành công)

	@Column({ type: "varchar", length: 100, nullable: true })
	trackingNumber?: string; // Mã vận đơn

	@Column({ type: "varchar", length: 100, nullable: true })
	shippingProvider?: string; // Đơn vị vận chuyển

	// Timestamps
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

	// Email tracking
	@Column({ type: "boolean", default: false })
	emailSent!: boolean;

	@Column({ type: "timestamp", nullable: true })
	emailSentAt?: Date;

	// Relations
	@ManyToOne(() => User, (user) => user.orders)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@OneToMany(() => OrderItem, (orderItem) => orderItem.order, { cascade: true })
	items!: OrderItem[];

	// One-to-one with payment (optional)
	@OneToOne(() => Payment, (payment) => payment.order, { cascade: true, nullable: true })
	payment?: Payment;

	// Applied coupon (nullable)
	@ManyToOne(() => Coupon, { nullable: true })
	@JoinColumn({ name: "couponId" })
	coupon?: Coupon;

	@Column({ type: "uuid", nullable: true })
	couponId?: string;
}
