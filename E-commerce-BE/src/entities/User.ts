// src/entity/User.ts
import "reflect-metadata";
import { Entity, Column, OneToMany, OneToOne } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";

import { UserStatus } from "../common/UserStatus";
import { UserRole } from "../common/UserRole";
import { Cart } from "./Cart";
import { Order } from "./Order";
import { Review } from "./Review";
import { Address } from "./Address";
import { Wishlist } from "./Wishlist";

@Entity("users")
export class User extends AbstractEntity {
	@Column({ type: "varchar", length: 255, unique: true })
	userName!: string;

	@Column({ type: "varchar", length: 255, unique: true })
	email!: string;

	// Password hash
	@Column({ type: "varchar", length: 255 })
	password!: string;

	@Column({ type: "enum", enum: UserStatus, default: UserStatus.ACTIVE })
	accountStatus!: UserStatus;

	@Column({ type: "enum", enum: UserRole, default: UserRole.USER })
	role!: UserRole;

	@Column({ type: "varchar", nullable: true, unique: true })
	phoneNumber?: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	fullName?: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	address?: string;

	@Column({ type: "varchar", length: 100, nullable: true })
	city?: string;

	@Column({ type: "date", nullable: true })
	dateOfBirth?: Date;

	@Column({ type: "enum", enum: ["MALE", "FEMALE", "OTHER"], nullable: true })
	gender?: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	avatar?: string;

	@Column({ type: "json", nullable: true })
	avatarHistory?: Array<{
		url: string;
		publicId: string;
		uploadedAt: Date;
	}>;

	// Relations
	@OneToOne(() => Cart, (cart) => cart.user, { cascade: true })
	cart!: Cart;

	@OneToMany(() => Order, (order) => order.user)
	orders!: Order[];

	@OneToMany(() => Review, (review) => review.user)
	reviews!: Review[];

	@OneToMany(() => Address, (address) => address.user, { cascade: true })
	addresses!: Address[];

	@OneToMany(() => Wishlist, (wishlist) => wishlist.user, { cascade: true })
	wishlists!: Wishlist[];
}
