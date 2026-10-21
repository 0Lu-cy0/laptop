import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

export enum BannerPosition {
	HERO = "HERO", // Banner chính
	SIDEBAR = "SIDEBAR", // Sidebar
	FOOTER = "FOOTER", // Footer
	CATEGORY = "CATEGORY", // Banner danh mục
	PRODUCT_DETAIL = "PRODUCT_DETAIL", // Trang chi tiết sản phẩm
}

export enum BannerType {
	IMAGE = "IMAGE", // Banner hình ảnh
	VIDEO = "VIDEO", // Banner video
	HTML = "HTML", // Banner HTML tùy chỉnh
}

@Entity("banners")
export class Banner extends AbstractEntity {
	@Column({ type: "varchar", length: 255 })
	title!: string;

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "varchar", length: 500 })
	imageUrl!: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	mobileImageUrl?: string; // Hình ảnh cho mobile

	@Column({ type: "varchar", length: 500, nullable: true })
	linkUrl?: string; // Link khi click banner

	@Column({ type: "boolean", default: false })
	openInNewTab!: boolean; // Mở link trong tab mới

	@Column({ type: "enum", enum: BannerPosition, default: BannerPosition.HERO })
	position!: BannerPosition;

	@Column({ type: "enum", enum: BannerType, default: BannerType.IMAGE })
	type!: BannerType;

	@Column({ type: "int", default: 0 })
	sortOrder!: number; // Thứ tự hiển thị

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "timestamp", nullable: true })
	startDate?: Date;

	@Column({ type: "timestamp", nullable: true })
	endDate?: Date;

	@Column({ type: "int", default: 0 })
	clickCount!: number; // Số lượt click

	@Column({ type: "int", default: 0 })
	viewCount!: number; // Số lượt hiển thị

	@Column({ type: "varchar", length: 100, nullable: true })
	targetAudience?: string; // Đối tượng mục tiêu

	@Column({ type: "json", nullable: true })
	deviceTargets?: string[]; // ["desktop", "mobile", "tablet"]
}
