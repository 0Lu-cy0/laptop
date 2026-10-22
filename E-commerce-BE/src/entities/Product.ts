import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn, OneToMany } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Category } from "./Category";
import { Brand } from "./Brand";
import { OrderItem } from "./OrderItem";
import { Review } from "./Review";
import { CartItem } from "./CartItem";
import { Wishlist } from "./Wishlist";
import { ProductImage } from "./ProductImage";

export enum ProductStatus {
	ACTIVE = "ACTIVE",
	INACTIVE = "INACTIVE",
	OUT_OF_STOCK = "OUT_OF_STOCK",
}

@Entity("products")
export class Product extends AbstractEntity {
	@Column({ type: "varchar", length: 255 })
	name!: string;

	@Column({ type: "varchar", length: 100, unique: true })
	sku!: string;

	@Column({ type: "varchar", length: 255, unique: true })
	slug!: string;

	@Column({ type: "text" })
	description!: string;

	@Column({ type: "text", nullable: true })
	specifications?: string;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	price!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	discountPrice?: number;

	@Column({ type: "int", default: 0 })
	stock!: number;

	@Column({ type: "int", default: 0 })
	sold!: number;

	@Column({ type: "varchar", length: 100, nullable: true })
	processor?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	ram?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	storage?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	graphics?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	screenSize?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	resolution?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	refreshRate?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	operatingSystem?: string;

	@Column({ type: "decimal", precision: 3, scale: 2, nullable: true })
	weight?: number;

	@Column({ type: "varchar", length: 100, nullable: true })
	dimensions?: string;

	@Column({ type: "varchar", length: 50, nullable: true })
	color?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	battery?: string;

	@Column({ type: "text", nullable: true })
	ports?: string;

	@Column({ type: "json", nullable: true })
	imageUrls?: string[];

	@Column({ type: "varchar", length: 500, nullable: true })
	thumbnailImage?: string;

	@Column({ type: "enum", enum: ProductStatus, default: ProductStatus.ACTIVE })
	status!: ProductStatus;

	@Column({ type: "boolean", default: false })
	isFeatured!: boolean;

	@Column({ type: "boolean", default: false })
	isNewArrival!: boolean;

	@Column({ type: "boolean", default: false })
	isBestSeller!: boolean;

	@Column({ type: "decimal", precision: 2, scale: 1, default: 0 })
	rating!: number;

	@Column({ type: "int", default: 0 })
	reviewCount!: number;

	@Column({ type: "int", default: 0 })
	viewCount!: number;

	@Column({ type: "varchar", length: 255, nullable: true })
	seoTitle?: string;

	@Column({ type: "text", nullable: true })
	seoDescription?: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	seoKeywords?: string;

	@ManyToOne(() => Category, (category) => category.products, { eager: true })
	@JoinColumn({ name: "categoryId" })
	category!: Category;

	@Column({ type: "uuid" })
	categoryId!: string;

	@ManyToOne(() => Brand, (brand) => brand.products, { eager: true })
	@JoinColumn({ name: "brandId" })
	brand!: Brand;

	@Column({ type: "uuid" })
	brandId!: string;

	@OneToMany(() => OrderItem, (orderItem) => orderItem.product)
	orderItems!: OrderItem[];

	@OneToMany(() => Review, (review) => review.product)
	reviews!: Review[];

	@OneToMany(() => CartItem, (cartItem) => cartItem.product)
	cartItems!: CartItem[];

	@OneToMany(() => Wishlist, (wishlist) => wishlist.product)
	wishlists!: Wishlist[];

	@OneToMany(() => ProductImage, (productImage) => productImage.product, { cascade: true })
	images!: ProductImage[];
}
