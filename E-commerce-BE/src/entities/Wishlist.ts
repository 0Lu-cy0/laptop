import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn, Unique } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { Product } from "./Product";

@Entity("wishlists")
@Unique(["userId", "productId"])
export class Wishlist extends AbstractEntity {
	@ManyToOne(() => User, (user) => user.wishlists)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@ManyToOne(() => Product, (product) => product.wishlists)
	@JoinColumn({ name: "productId" })
	product!: Product;

	@Column({ type: "uuid" })
	productId!: string;

	@Column({ type: "text", nullable: true })
	notes?: string;
}
