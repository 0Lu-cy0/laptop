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
	sku!: string; // Mã sản phẩm

	@Column({ type: "varchar", length: 255, unique: true })
	slug!: string; // URL-friendly name

	@Column({ type: "text" })
	description!: string;

	@Column({ type: "text", nullable: true })
	specifications?: string; // Chi tiết kỹ thuật

	@Column({ type: "decimal", precision: 12, scale: 2 })
	price!: number;

	@Column({ type: "decimal", precision: 12, scale: 2, nullable: true })
	discountPrice?: number; // Giá khuyến mãi

	@Column({ type: "int", default: 0 })
	stock!: number; // Số lượng tồn kho

	@Column({ type: "int", default: 0 })
	sold!: number; // Số lượng đã bán

	// Laptop specifications
	@Column({ type: "varchar", length: 100, nullable: true })
	processor?: string; // Intel i7-12700H, AMD Ryzen 7 5800H

	@Column({ type: "varchar", length: 50, nullable: true })
	ram?: string; // 8GB, 16GB, 32GB DDR4

	@Column({ type: "varchar", length: 100, nullable: true })
	storage?: string; // 512GB SSD, 1TB HDD + 256GB SSD

	@Column({ type: "varchar", length: 100, nullable: true })
	graphics?: string; // NVIDIA GTX 1650, RTX 3060

	@Column({ type: "varchar", length: 50, nullable: true })
	screenSize?: string; // 15.6", 17.3"

	@Column({ type: "varchar", length: 100, nullable: true })
	resolution?: string; // 1920x1080, 2560x1440, 4K

	@Column({ type: "varchar", length: 50, nullable: true })
	refreshRate?: string; // 60Hz, 120Hz, 144Hz

	@Column({ type: "varchar", length: 50, nullable: true })
	operatingSystem?: string; // Windows 11, FreeDOS

	@Column({ type: "decimal", precision: 3, scale: 2, nullable: true })
	weight?: number; // Kg

	@Column({ type: "varchar", length: 100, nullable: true })
	dimensions?: string; // 35.7 x 23.5 x 1.9 cm

	@Column({ type: "varchar", length: 50, nullable: true })
	color?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	battery?: string; // 53.28 Wh, 4-cell

	@Column({ type: "text", nullable: true })
	ports?: string; // USB-C, USB 3.0, HDMI, etc.

	@Column({ type: "json", nullable: true })
	imageUrls?: string[]; // Array of image URLs (backup)

	@Column({ type: "varchar", length: 500, nullable: true })
	thumbnailImage?: string; // Main product image

	@Column({ type: "enum", enum: ProductStatus, default: ProductStatus.ACTIVE })
	status!: ProductStatus;

	@Column({ type: "boolean", default: false })
	isFeatured!: boolean; // Sản phẩm nổi bật

	@Column({ type: "boolean", default: false })
	isNewArrival!: boolean; // Sản phẩm mới

	@Column({ type: "boolean", default: false })
	isBestSeller!: boolean; // Bán chạy

	@Column({ type: "decimal", precision: 2, scale: 1, default: 0 })
	rating!: number; // Đánh giá trung bình 0-5

	@Column({ type: "int", default: 0 })
	reviewCount!: number;

	@Column({ type: "int", default: 0 })
	viewCount!: number; // Lượt xem

	@Column({ type: "varchar", length: 255, nullable: true })
	seoTitle?: string;

	@Column({ type: "text", nullable: true })
	seoDescription?: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	seoKeywords?: string;

	// Relations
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
