import "reflect-metadata";
import { Entity, Column, OneToMany } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Product } from "./Product";

@Entity("brands")
export class Brand extends AbstractEntity {
	@Column({ type: "varchar", length: 255, unique: true })
	name!: string; // Dell, HP, Asus, Acer, Lenovo, MSI

	@Column({ type: "varchar", length: 255, unique: true })
	slug!: string; // dell, hp, asus

	@Column({ type: "varchar", length: 500, nullable: true })
	logo?: string; // Brand logo URL

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	country?: string; // Quốc gia

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "int", default: 0 })
	sortOrder!: number;

	// Relations
	@OneToMany(() => Product, (product) => product.brand)
	products!: Product[];
}
