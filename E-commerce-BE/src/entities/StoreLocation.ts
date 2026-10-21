import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

@Entity("store_locations")
export class StoreLocation extends AbstractEntity {
	@Column({ type: "varchar", length: 200 })
	name!: string; // Tên cửa hàng / chi nhánh

	@Column({ type: "varchar", length: 255 })
	address!: string; // Địa chỉ đầy đủ

	@Column({ type: "varchar", length: 100 })
	ward!: string; // Phường/Xã

	@Column({ type: "varchar", length: 100 })
	district!: string; // Quận/Huyện

	@Column({ type: "varchar", length: 100 })
	city!: string; // Tỉnh/Thành phố

	@Column({ type: "decimal", precision: 10, scale: 7 })
	latitude!: number; // Vĩ độ

	@Column({ type: "decimal", precision: 10, scale: 7 })
	longitude!: number; // Kinh độ

	@Column({ type: "varchar", length: 20 })
	phone!: string; // Số điện thoại

	@Column({ type: "varchar", length: 100, nullable: true })
	email?: string; // Email

	@Column({ type: "text", nullable: true })
	description?: string; // Mô tả thêm

	@Column({ type: "varchar", length: 100, nullable: true })
	openingHours?: string; // Giờ mở cửa (VD: "8:00 - 22:00")

	@Column({ type: "boolean", default: true })
	isActive!: boolean; // Có đang hoạt động không

	@Column({ type: "boolean", default: false })
	isMain!: boolean; // Có phải chi nhánh chính không
}
