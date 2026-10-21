import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Coupon } from "./Coupon";
import { User } from "./User";
import { Order } from "./Order";

@Entity("coupon_usages")
export class CouponUsage extends AbstractEntity {
	@ManyToOne(() => Coupon)
	@JoinColumn({ name: "couponId" })
	coupon!: Coupon;

	@Column({ type: "uuid" })
	couponId!: string;

	@ManyToOne(() => User)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@ManyToOne(() => Order, { nullable: true })
	@JoinColumn({ name: "orderId" })
	order?: Order;

	@Column({ type: "uuid", nullable: true })
	orderId?: string;

	@Column({ type: "timestamp" })
	usedAt!: Date;
}
