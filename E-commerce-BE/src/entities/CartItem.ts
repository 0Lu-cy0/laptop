import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Cart } from "./Cart";
import { Product } from "./Product";

@Entity("cart_items")
export class CartItem extends AbstractEntity {
	@Column({ type: "int" })
	quantity!: number;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	price!: number; // Giá tại thời điểm thêm vào giỏ

	@Column({ type: "decimal", precision: 12, scale: 2 })
	totalPrice!: number; // quantity * price

	// Relations
	@ManyToOne(() => Cart, (cart) => cart.items, { onDelete: "CASCADE" })
	@JoinColumn({ name: "cartId" })
	cart!: Cart;

	@Column({ type: "uuid" })
	cartId!: string;

	@ManyToOne(() => Product, (product) => product.cartItems)
	@JoinColumn({ name: "productId" })
	product!: Product;

	@Column({ type: "uuid" })
	productId!: string;
}
