import "reflect-metadata";
import { Entity, Column } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

@Entity("store_locations")
export class StoreLocation extends AbstractEntity {
	@Column({ type: "varchar", length: 200 })
	name!: string;

	@Column({ type: "varchar", length: 255 })
	address!: string;

	@Column({ type: "varchar", length: 100 })
	ward!: string;

	@Column({ type: "varchar", length: 100 })
	district!: string;

	@Column({ type: "varchar", length: 100 })
	city!: string;

	@Column({ type: "decimal", precision: 10, scale: 7 })
	latitude!: number;

	@Column({ type: "decimal", precision: 10, scale: 7 })
	longitude!: number;

	@Column({ type: "varchar", length: 20 })
	phone!: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	email?: string;

	@Column({ type: "text", nullable: true })
	description?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	openingHours?: string;

	@Column({ type: "boolean", default: true })
	isActive!: boolean;

	@Column({ type: "boolean", default: false })
	isMain!: boolean;
}
