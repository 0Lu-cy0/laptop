import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { Product } from "./Product";

export enum ReviewStatus {
	PENDING = "PENDING", // Chờ duyệt
	APPROVED = "APPROVED", // Đã duyệt
	REJECTED = "REJECTED", // Bị từ chối
}

@Entity("reviews")
export class Review extends AbstractEntity {
	@Column({ type: "int" })
	rating!: number; // 1-5 stars (1-5)

	@Column({ type: "varchar", length: 255, nullable: true })
	title?: string; // Tiêu đề đánh giá

	@Column({ type: "text", nullable: true })
	comment?: string;

	@Column({ type: "json", nullable: true })
	images?: string[]; // Review images

	@Column({ type: "json", nullable: true })
	pros?: string[]; // Ưu điểm

	@Column({ type: "json", nullable: true })
	cons?: string[]; // Nhược điểm

	@Column({ type: "enum", enum: ReviewStatus, default: ReviewStatus.PENDING })
	status!: ReviewStatus;

	@Column({ type: "boolean", default: false })
	isVerifiedPurchase!: boolean; // Đã mua hàng hay chưa

	@Column({ type: "int", default: 0 })
	likeCount!: number; // Số lượt thích

	@Column({ type: "int", default: 0 })
	dislikeCount!: number; // Số lượt không thích

	@Column({ type: "text", nullable: true })
	adminResponse?: string; // Phản hồi từ admin/shop

	@Column({ type: "timestamp", nullable: true })
	adminResponseAt?: Date;

	// Relations
	@ManyToOne(() => User, (user) => user.reviews)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@ManyToOne(() => Product, (product) => product.reviews)
	@JoinColumn({ name: "productId" })
	product!: Product;

	@Column({ type: "uuid" })
	productId!: string;
}
