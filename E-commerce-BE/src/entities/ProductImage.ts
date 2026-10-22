import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Product } from "./Product";

@Entity("product_images")
export class ProductImage extends AbstractEntity {
	@Column({ type: "varchar", length: 500 })
	imageUrl!: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	altText?: string;

	@Column({ type: "boolean", default: false })
	isPrimary!: boolean;

	@Column({ type: "int", default: 0 })
	sortOrder!: number;

	@Column({ type: "varchar", length: 50, nullable: true })
	imageType?: string;

	@ManyToOne(() => Product, (product) => product.images)
	@JoinColumn({ name: "productId" })
	product!: Product;

	@Column({ type: "uuid" })
	productId!: string;
}
