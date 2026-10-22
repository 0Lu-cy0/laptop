import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

export enum BannerPosition {
	HERO = "HERO",
	SIDEBAR = "SIDEBAR",
	FOOTER = "FOOTER",
	CATEGORY = "CATEGORY",
	PRODUCT_DETAIL = "PRODUCT_DETAIL",
}

export enum BannerType {
	IMAGE = "IMAGE",
	VIDEO = "VIDEO",
	HTML = "HTML",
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
	mobileImageUrl?: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	linkUrl?: string;

	@Column({ type: "boolean", default: false })
	openInNewTab!: boolean;

	@Column({ type: "enum", enum: BannerPosition, default: BannerPosition.HERO })
	position!: BannerPosition;

	@Column({ type: "enum", enum: BannerType, default: BannerType.IMAGE })
	type!: BannerType;

	@Column({ type: "int", default: 0 })
	sortOrder!: number;

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "timestamp", nullable: true })
	startDate?: Date;

	@Column({ type: "timestamp", nullable: true })
	endDate?: Date;

	@Column({ type: "int", default: 0 })
	clickCount!: number;

	@Column({ type: "int", default: 0 })
	viewCount!: number;

	@Column({ type: "varchar", length: 100, nullable: true })
	targetAudience?: string;

	@Column({ type: "json", nullable: true })
	deviceTargets?: string[];
}
