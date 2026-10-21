import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

export enum CouponType {
	PERCENTAGE = "PERCENTAGE", // Giảm %
	FIXED_AMOUNT = "FIXED_AMOUNT", // Giảm số tiền cố định
}

export enum CouponStatus {
	ACTIVE = "ACTIVE",
	INACTIVE = "INACTIVE",
	EXPIRED = "EXPIRED",
}

@Entity("coupons")
export class Coupon extends AbstractEntity {
	@Column({ type: "varchar", length: 50, unique: true })
	code!: string; // SUMMER2024, NEW2024

	@Column({ type: "varchar", length: 255 })
	name!: string;

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "enum", enum: CouponType })
	type!: CouponType;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	value!: number; // Giá trị giảm (% hoặc số tiền)

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	minOrderAmount?: number; // Giá trị đơn hàng tối thiểu

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	maxDiscountAmount?: number; // Số tiền giảm tối đa

	@Column({ type: "int", nullable: true })
	usageLimit?: number; // Số lần sử dụng tối đa

	@Column({ type: "int", default: 0 })
	usedCount!: number; // Số lần đã sử dụng

	@Column({ type: "int", nullable: true })
	usageLimitPerUser?: number; // Giới hạn sử dụng mỗi user

	@Column({ type: "timestamp" })
	startDate!: Date;

	@Column({ type: "timestamp" })
	endDate!: Date;

	@Column({ type: "enum", enum: CouponStatus, default: CouponStatus.ACTIVE })
	status!: CouponStatus;

	@Column({ type: "boolean", default: false })
	isFirstOrderOnly!: boolean; // Chỉ áp dụng cho đơn hàng đầu tiên

	@Column({ type: "json", nullable: true })
	applicableCategories?: string[]; // Danh mục áp dụng

	@Column({ type: "json", nullable: true })
	applicableBrands?: string[]; // Thương hiệu áp dụng

	@Column({ type: "json", nullable: true })
	applicableProducts?: string[]; // Sản phẩm áp dụng
}
