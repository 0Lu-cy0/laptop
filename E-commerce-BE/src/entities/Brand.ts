import "reflect-metadata";
import { Entity, Column, OneToMany } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Product } from "./Product";

@Entity("brands")
export class Brand extends AbstractEntity {
	@Column({ type: "varchar", length: 255, unique: true })
	name!: string;

	@Column({ type: "varchar", length: 255, unique: true })
	slug!: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	logo?: string;

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	country?: string;

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "int", default: 0 })
	sortOrder!: number;

	@OneToMany(() => Product, (product) => product.brand)
	products!: Product[];
}
