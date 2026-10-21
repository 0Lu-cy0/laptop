import "reflect-metadata";
import { Entity, Column, OneToMany } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Product } from "./Product";

@Entity("categories")
export class Category extends AbstractEntity {
	@Column({ type: "varchar", length: 255, unique: true })
	name!: string; // Gaming, Business, Ultrabook, Workstation

	@Column({ type: "varchar", length: 255, unique: true })
	slug!: string; // gaming-laptops, business-laptops

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	image?: string; // Category image URL

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "int", default: 0 })
	sortOrder!: number; // Thứ tự hiển thị

	// Relations
	@OneToMany(() => Product, (product) => product.category)
	products!: Product[];
}
