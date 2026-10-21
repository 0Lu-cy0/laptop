import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";

@Entity("addresses")
export class Address extends AbstractEntity {
	@Column({ type: "varchar", length: 100 })
	recipientName!: string; // Tên người nhận

	@Column({ type: "varchar", length: 20 })
	recipientPhone!: string; // Số điện thoại người nhận

	@Column({ type: "varchar", length: 255 })
	streetAddress!: string; // Số nhà, tên đường

	@Column({ type: "varchar", length: 100 })
	ward!: string; // Phường/Xã

	@Column({ type: "varchar", length: 100 })
	district!: string; // Quận/Huyện

	@Column({ type: "varchar", length: 100 })
	city!: string; // Tỉnh/Thành phố

	@Column({ type: "varchar", length: 20, nullable: true })
	postalCode?: string; // Mã bưu điện

	@Column({ type: "boolean", default: false })
	isDefault!: boolean; // Địa chỉ mặc định

	@Column({ type: "enum", enum: ["HOME", "OFFICE", "OTHER"], default: "HOME" })
	type!: string; // Loại địa chỉ

	@Column({ type: "text", nullable: true })
	notes?: string; // Ghi chú thêm

	// Relations
	@ManyToOne(() => User, (user) => user.addresses)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;
}
