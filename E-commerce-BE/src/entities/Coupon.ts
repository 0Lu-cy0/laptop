import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

export enum CouponType {
	PERCENTAGE = "PERCENTAGE",
	FIXED_AMOUNT = "FIXED_AMOUNT",
}

export enum CouponStatus {
	ACTIVE = "ACTIVE",
	INACTIVE = "INACTIVE",
	EXPIRED = "EXPIRED",
}

@Entity("coupons")
export class Coupon extends AbstractEntity {
	@Column({ type: "varchar", length: 50, unique: true })
	code!: string;

	@Column({ type: "varchar", length: 255 })
	name!: string;

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "enum", enum: CouponType })
	type!: CouponType;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	value!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	minOrderAmount?: number;

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	maxDiscountAmount?: number;

	@Column({ type: "int", nullable: true })
	usageLimit?: number;

	@Column({ type: "int", default: 0 })
	usedCount!: number;

	@Column({ type: "int", nullable: true })
	usageLimitPerUser?: number;

	@Column({ type: "timestamp" })
	startDate!: Date;

	@Column({ type: "timestamp" })
	endDate!: Date;

	@Column({ type: "enum", enum: CouponStatus, default: CouponStatus.ACTIVE })
	status!: CouponStatus;

	@Column({ type: "boolean", default: false })
	isFirstOrderOnly!: boolean;

	@Column({ type: "json", nullable: true })
	applicableCategories?: string[];

	@Column({ type: "json", nullable: true })
	applicableBrands?: string[];

	@Column({ type: "json", nullable: true })
	applicableProducts?: string[];
}
