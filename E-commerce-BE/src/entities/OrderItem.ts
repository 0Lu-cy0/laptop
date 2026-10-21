import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Order } from "./Order";
import { Product } from "./Product";

@Entity("order_items")
export class OrderItem extends AbstractEntity {
	@Column({ type: "int" })
	quantity!: number;

	@Column({ type: "decimal", precision: 12, scale: 2 })
	price!: number; // Giá tại thời điểm mua

	@Column({ type: "decimal", precision: 12, scale: 2 })
	totalPrice!: number; // quantity * price

	// Lưu thông tin sản phẩm tại thời điểm mua (để backup khi sản phẩm bị xóa)
	@Column({ type: "varchar", length: 255 })
	productName!: string;

	@Column({ type: "varchar", length: 100 })
	productSku!: string;

	@Column({ type: "varchar", length: 500, nullable: true })
	productImage?: string;

	@Column({ type: "text", nullable: true })
	productSpecs?: string; // Thông số kỹ thuật tại thời điểm mua

	// Relations
	@ManyToOne(() => Order, (order) => order.items, { onDelete: "CASCADE" })
	@JoinColumn({ name: "orderId" })
	order!: Order;

	@Column({ type: "uuid" })
	orderId!: string;

	@ManyToOne(() => Product, (product) => product.orderItems)
	@JoinColumn({ name: "productId" })
	product!: Product;

	@Column({ type: "uuid" })
	productId!: string;
}
