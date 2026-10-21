import "reflect-metadata";
import { Entity, Column, OneToMany, OneToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { User } from "./User";
import { CartItem } from "./CartItem";

@Entity("carts")
export class Cart extends AbstractEntity {
	@Column({ type: "decimal", precision: 12, scale: 2, default: 0 })
	totalAmount!: number; // Tổng tiền trong giỏ hàng

	@Column({ type: "int", default: 0 })
	totalItems!: number; // Tổng số lượng sản phẩm

	// Relations
	@OneToOne(() => User, (user) => user.cart)
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;

	@OneToMany(() => CartItem, (cartItem) => cartItem.cart, { cascade: true })
	items!: CartItem[];
}
