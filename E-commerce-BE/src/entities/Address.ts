import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";

@Entity("addresses")
export class Address extends AbstractEntity {
	@Column({ type: "varchar", length: 100 })
	recipientName!: string;

	@Column({ type: "varchar", length: 20 })
	recipientPhone!: string;

	@Column({ type: "varchar", length: 255 })
	streetAddress!: string;

	@Column({ type: "varchar", length: 100 })
	ward!: string;

	// Cấp huyện đã bãi bỏ từ 01/07/2025 (cơ cấu 2 cấp): cột giữ lại dạng nullable
	// để không phá dữ liệu cũ, địa chỉ mới theo dropdown hành chính không còn ghi.
	@Column({ type: "varchar", length: 100, nullable: true })
	district?: string;

	// Mã hành chính theo danh mục Tổng cục Thống kê; địa chỉ cũ (text tự do) để null.
	@Column({ type: "int", nullable: true })
	provinceCode?: number;

	@Column({ type: "int", nullable: true })
	wardCode?: number;

	@Column({ type: "varchar", length: 100 })
	city!: string;

	@Column({ type: "varchar", length: 20, nullable: true })
	postalCode?: string;

	@Column({ type: "boolean", default: false })
	isDefault!: boolean;

	@Column({ type: "enum", enum: ["HOME", "OFFICE", "OTHER"], default: "HOME" })
	type!: string;

	@Column({ type: "text", nullable: true })
	notes?: string;

	@ManyToOne(() => User, (user) => user.addresses)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;
}
