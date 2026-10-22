import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";

@Entity("addresses")
export class Address extends AbstractEntity {
	@Column({ type: "varchar", length: 100 })
	recipientName!: string;

	@Column({ type: "varchar", length: 20 })
	recipientPhone!: string;

	@Column({ type: "varchar", length: 255 })
	streetAddress!: string;

	@Column({ type: "varchar", length: 100 })
	ward!: string;

	@Column({ type: "varchar", length: 100 })
	district!: string;

	@Column({ type: "varchar", length: 100 })
	city!: string;

	@Column({ type: "varchar", length: 20, nullable: true })
	postalCode?: string;

	@Column({ type: "boolean", default: false })
	isDefault!: boolean;

	@Column({ type: "enum", enum: ["HOME", "OFFICE", "OTHER"], default: "HOME" })
	type!: string;

	@Column({ type: "text", nullable: true })
	notes?: string;

	@ManyToOne(() => User, (user) => user.addresses)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;
}
