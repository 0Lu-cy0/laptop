import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn, Unique } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { Product } from "./Product";

@Entity("wishlists")
@Unique(["userId", "productId"]) // Một user chỉ có thể thêm một sản phẩm vào wishlist một lần
export class Wishlist extends AbstractEntity {
	// Relations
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
	notes?: string; // Ghi chú cá nhân về sản phẩm
}
