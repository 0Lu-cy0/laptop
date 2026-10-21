import "reflect-metadata";
import { Entity, Column, OneToOne, JoinColumn } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { PaymentStatus } from "../common/PaymentStatus";
import { Order } from "./Order";

@Entity("payments")
export class Payment extends AbstractEntity {
	@Column({ type: "enum", enum: PaymentStatus })
	paymentStatus!: PaymentStatus;

	@Column({ type: "decimal", precision: 10, scale: 2 })
	amount!: number;

	@Column({ type: "uuid" })
	orderId!: string;

	@OneToOne(() => Order)
	@JoinColumn({ name: "orderId" })
	order!: Order;

	@Column({ type: "varchar", length: 50 })
	paymentMethod!: string;
}
