import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { Product } from "./Product";

export enum ReviewStatus {
	PENDING = "PENDING",
	APPROVED = "APPROVED",
	REJECTED = "REJECTED",
}

@Entity("reviews")
export class Review extends AbstractEntity {
	@Column({ type: "int" })
	rating!: number;

	@Column({ type: "varchar", length: 255, nullable: true })
	title?: string;

	@Column({ type: "text", nullable: true })
	comment?: string;

	@Column({ type: "json", nullable: true })
	images?: string[];

	@Column({ type: "json", nullable: true })
	pros?: string[];

	@Column({ type: "json", nullable: true })
	cons?: string[];

	@Column({ type: "enum", enum: ReviewStatus, default: ReviewStatus.PENDING })
	status!: ReviewStatus;

	@Column({ type: "boolean", default: false })
	isVerifiedPurchase!: boolean;

	@Column({ type: "int", default: 0 })
	likeCount!: number;

	@Column({ type: "int", default: 0 })
	dislikeCount!: number;

	@Column({ type: "text", nullable: true })
	adminResponse?: string;

	@Column({ type: "timestamp", nullable: true })
	adminResponseAt?: Date;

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
