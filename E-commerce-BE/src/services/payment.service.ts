import { Repository } from "typeorm";
import AppDataSource from "../config/database";
import { Payment } from "../entities/Payment";
import { Order } from "../entities/Order";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { PaymentStatus as CommonPaymentStatus } from "../common/PaymentStatus";

export class PaymentService {
	private paymentRepository: Repository<Payment>;
	private orderRepository: Repository<Order>;

	constructor() {
		this.paymentRepository = AppDataSource.getRepository(Payment);
		this.orderRepository = AppDataSource.getRepository(Order);
	}

	async createPaymentRecord(
		orderId: string,
		amount: number,
		method: string,
		status: CommonPaymentStatus = CommonPaymentStatus.PENDING,
	) {
		const payment = this.paymentRepository.create({
			orderId,
			amount,
			paymentMethod: method,
			paymentStatus: status,
		});

		return await this.paymentRepository.save(payment);
	}

	async getPaymentByOrderNumber(orderNumber: string) {
		const order = await this.orderRepository.findOne({ where: { orderNumber } });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		const payment = await this.paymentRepository.findOne({ where: { orderId: order.id } });
		if (!payment) throw new ApiException(ErrorCode.PAYMENT_ERROR, "Payment not found");

		return payment;
	}

	async updatePaymentStatusByOrderNumber(orderNumber: string, status: CommonPaymentStatus, transactionId?: string) {
		const order = await this.orderRepository.findOne({ where: { orderNumber } });
		if (!order) throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");

		const payment = await this.paymentRepository.findOne({ where: { orderId: order.id } });
		if (!payment) {
			// create a payment record if missing
			return await this.createPaymentRecord(
				order.id,
				order.totalAmount,
				order.paymentMethod as unknown as string,
				status,
			);
		}

		payment.paymentStatus = status;
		await this.paymentRepository.save(payment);

		// Also persist transaction id on order if provided
		if (transactionId) {
			order.paymentTransactionId = transactionId;
			await this.orderRepository.save(order);
		}

		return payment;
	}

	// ====== ADMIN METHODS ======

	async getAllPayments(filters: {
		page: number;
		limit: number;
		status?: string;
		method?: string;
		startDate?: Date;
		endDate?: Date;
	}) {
		const query = this.paymentRepository
			.createQueryBuilder("payment")
			.leftJoinAndSelect("payment.order", "order");

		// Filter by status
		if (filters.status) {
			query.andWhere("payment.paymentStatus = :status", { status: filters.status });
		}

		// Filter by payment method
		if (filters.method) {
			query.andWhere("payment.paymentMethod = :method", { method: filters.method });
		}

		// Filter by date range
		if (filters.startDate) {
			query.andWhere("payment.createdAt >= :startDate", { startDate: filters.startDate });
		}

		if (filters.endDate) {
			const endOfDay = new Date(filters.endDate);
			endOfDay.setHours(23, 59, 59, 999);
			query.andWhere("payment.createdAt <= :endDate", { endDate: endOfDay });
		}

		// Pagination
		const skip = (filters.page - 1) * filters.limit;
		query.skip(skip).take(filters.limit);
		query.orderBy("payment.createdAt", "DESC");

		const [payments, total] = await query.getManyAndCount();

		return {
			payments,
			pagination: {
				total,
				page: filters.page,
				limit: filters.limit,
				totalPages: Math.ceil(total / filters.limit),
			},
		};
	}

	async getPaymentById(id: string) {
		const payment = await this.paymentRepository.findOne({
			where: { id },
			relations: ["order"],
		});

		if (!payment) {
			throw new ApiException(ErrorCode.PAYMENT_ERROR, "Payment not found");
		}

		return payment;
	}

	async updatePaymentStatus(id: string, status: string) {
		const payment = await this.paymentRepository.findOne({ where: { id } });

		if (!payment) {
			throw new ApiException(ErrorCode.PAYMENT_ERROR, "Payment not found");
		}

		payment.paymentStatus = status as CommonPaymentStatus;
		await this.paymentRepository.save(payment);

		return payment;
	}

	async getPaymentStatistics(startDate?: Date, endDate?: Date) {
		const query = this.paymentRepository.createQueryBuilder("payment");

		if (startDate) {
			query.andWhere("payment.createdAt >= :startDate", { startDate });
		}

		if (endDate) {
			const endOfDay = new Date(endDate);
			endOfDay.setHours(23, 59, 59, 999);
			query.andWhere("payment.createdAt <= :endDate", { endDate: endOfDay });
		}

		const totalPayments = await query.clone().getCount();
		const totalAmount = await query.clone().select("SUM(payment.amount)", "total").getRawOne();

		const statusBreakdown = await query
			.clone()
			.select("payment.paymentStatus", "status")
			.addSelect("COUNT(*)", "count")
			.addSelect("SUM(payment.amount)", "amount")
			.groupBy("payment.paymentStatus")
			.getRawMany();

		const methodBreakdown = await query
			.clone()
			.select("payment.paymentMethod", "method")
			.addSelect("COUNT(*)", "count")
			.addSelect("SUM(payment.amount)", "amount")
			.groupBy("payment.paymentMethod")
			.getRawMany();

		return {
			totalPayments,
			totalAmount: totalAmount?.total || 0,
			statusBreakdown: statusBreakdown.map((item) => ({
				status: item.status,
				count: parseInt(item.count),
				amount: item.amount || 0,
			})),
			methodBreakdown: methodBreakdown.map((item) => ({
				method: item.method,
				count: parseInt(item.count),
				amount: item.amount || 0,
			})),
		};
	}
}
