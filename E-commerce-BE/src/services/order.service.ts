import { Repository, In } from "typeorm";
import AppDataSource from "../config/database";
import { Order, OrderStatus, PaymentMethod } from "../entities/Order";
import { OrderItem } from "../entities/OrderItem";
import { Cart } from "../entities/Cart";
import { CartItem } from "../entities/CartItem";
import { Product } from "../entities/Product";
import { User } from "../entities/User";
import { Address } from "../entities/Address";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { MoMoPaymentService } from "./momo-payment.service";
import { PaymentStatus as CommonPaymentStatus } from "../common/PaymentStatus";
import { CouponService } from "./coupon.service";
import { Coupon } from "../entities/Coupon";
import { notificationService } from "./notification.service";
import { NotificationType } from "../entities/Notification";
import emailService from "./email.service";
import { OrderRes } from "../dto/res/order.res";
import shippingService from "./shipping.service";

export enum PaymentStatus {
	UNPAID = "UNPAID",
	PAID = "PAID",
	FAILED = "FAILED",
	REFUNDED = "REFUNDED",
}

export interface CreateOrderData {
	shippingAddress: string;
	shippingWard: string;
	shippingDistrict: string;
	shippingCity: string;
	shippingPhone: string;
	customerName: string;
	customerEmail?: string;
	paymentMethod: PaymentMethod;
	notes?: string;
	couponCode?: string;
	latitude?: number;
	longitude?: number;
}

export interface BuyNowOrderData {
	productId: string;
	quantity: number;
	paymentMethod: PaymentMethod;
	notes?: string;
	couponCode?: string;
}

export interface CreateOrderFromSelectedItemsData extends CreateOrderData {
	cartItemIds: string[];
}

export class OrderService {
	private orderRepository: Repository<Order>;
	private orderItemRepository: Repository<OrderItem>;
	private cartRepository: Repository<Cart>;
	private cartItemRepository: Repository<CartItem>;
	private productRepository: Repository<Product>;
	private userRepository: Repository<User>;
	private addressRepository: Repository<Address>;
	private momoService: MoMoPaymentService;
	private couponService: CouponService;
	private couponRepository: Repository<Coupon>;

	constructor() {
		this.orderRepository = AppDataSource.getRepository(Order);
		this.orderItemRepository = AppDataSource.getRepository(OrderItem);
		this.cartRepository = AppDataSource.getRepository(Cart);
		this.cartItemRepository = AppDataSource.getRepository(CartItem);
		this.productRepository = AppDataSource.getRepository(Product);
		this.userRepository = AppDataSource.getRepository(User);
		this.addressRepository = AppDataSource.getRepository(Address);
		this.couponRepository = AppDataSource.getRepository(Coupon);
		this.momoService = new MoMoPaymentService();
		this.couponService = new CouponService();
	}

	async createOrder(userId: string, orderData: CreateOrderData) {
		const cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items", "items.product", "items.product.brand", "items.product.category"],
		});

		if (!cart || !cart.items || cart.items.length === 0) {
			throw new ApiException(ErrorCode.CART_EMPTY, "Cart is empty");
		}

		for (const item of cart.items) {
			if (item.product.stock < item.quantity) {
				throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, `Not enough stock for ${item.product.name}`);
			}
		}

		const subtotalAmount = cart.totalAmount;
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			orderData.latitude,
			orderData.longitude,
			orderData.shippingAddress,
			orderData.shippingDistrict,
			orderData.shippingCity,
		);
		const taxAmount = this.calculateTax(subtotalAmount);

		let discountAmount = 0;
		let appliedCoupon = null;

		if (orderData.couponCode) {
			const couponValidation = await this.couponService.validateCoupon(
				orderData.couponCode,
				userId,
				subtotalAmount,
				cart.items.map((item) => ({
					productId: item.productId,
					categoryId: item.product.category?.id,
					brandId: item.product.brand?.id,
					quantity: item.quantity,
					price: item.price,
				})),
			);

			if (couponValidation.valid && couponValidation.coupon) {
				discountAmount = couponValidation.discount || 0;
				appliedCoupon = couponValidation.coupon;
				await this.couponService.reserveCouponUsage(orderData.couponCode, userId);
			} else {
				throw new ApiException(ErrorCode.BAD_REQUEST, `Invalid coupon: ${couponValidation.reason}`);
			}
		}
		const totalAmount = subtotalAmount + shippingFee + taxAmount - discountAmount;
		const totalItems = cart.totalItems;

		const orderNumber = await this.generateOrderNumber();

		const order = this.orderRepository.create({
			orderNumber,
			userId,
			subtotalAmount,
			shippingFee,
			taxAmount,
			discountAmount,
			totalAmount,
			totalItems,
			paymentMethod: orderData.paymentMethod,
			shippingAddress: orderData.shippingAddress,
			shippingWard: orderData.shippingWard,
			shippingDistrict: orderData.shippingDistrict,
			shippingCity: orderData.shippingCity,
			shippingPhone: orderData.shippingPhone,
			customerName: orderData.customerName,
			customerEmail: orderData.customerEmail,
			notes: orderData.notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await this.orderRepository.save(order);

		for (const cartItem of cart.items) {
			const orderItem = this.orderItemRepository.create({
				orderId: savedOrder.id,
				productId: cartItem.productId,
				quantity: cartItem.quantity,
				price: cartItem.price,
				totalPrice: cartItem.totalPrice,
				productName: cartItem.product.name,
				productSku: cartItem.product.sku,
				productImage: cartItem.product.thumbnailImage,
				productSpecs: this.getProductSpecs(cartItem.product),
			});

			await this.orderItemRepository.save(orderItem);

			await this.productRepository.update(
				{ id: cartItem.productId },
				{
					stock: () => `stock - ${cartItem.quantity}`,
					sold: () => `sold + ${cartItem.quantity}`,
				},
			);
		}

		await this.cartItemRepository.delete({ cartId: cart.id });

		await this.cartRepository.update(
			{ id: cart.id },
			{
				totalAmount: 0,
				totalItems: 0,
			},
		);

		try {
			await notificationService.createOrderNotification(
				userId,
				savedOrder.orderNumber,
				NotificationType.ORDER_CREATED,
			);
		} catch (error) {
			console.error("Failed to send order notification:", error);
		}

		try {
			const user = await this.userRepository.findOne({ where: { id: userId } });
			if (user && user.email) {
				const emailOrderData = {
					orderNumber: savedOrder.orderNumber,
					customerName: orderData.customerName,
					subtotalAmount: savedOrder.subtotalAmount,
					totalAmount: savedOrder.totalAmount,
					discountAmount: savedOrder.discountAmount,
					couponCode: appliedCoupon?.code || undefined,
					shippingFee: savedOrder.shippingFee,
					orderDate: new Date().toLocaleDateString("vi-VN"),
					productImage: cart.items[0]?.product?.thumbnailImage,
					productName:
						cart.items.length === 1 ? cart.items[0]?.product?.name : `${cart.items.length} sản phẩm`,
				};

				await emailService.sendOrderConfirmation(user.email, emailOrderData);

				await this.orderRepository.update(
					{ id: savedOrder.id },
					{ emailSent: true, emailSentAt: new Date() },
				);
			}
		} catch (error) {
			console.error("Failed to send order confirmation email:", error);
		}

		return {
			order: await this.getOrderById(savedOrder.id),
			paymentUrl: null,
			message:
				orderData.paymentMethod === PaymentMethod.MOMO
					? "Order created successfully. Use payment API to get MoMo payment URL."
					: "Order created successfully.",
		};
	}

	async buyNow(userId: string, buyNowData: BuyNowOrderData) {
		const { productId, quantity, paymentMethod, notes, couponCode } = buyNowData;

		if (!paymentMethod || (paymentMethod !== PaymentMethod.COD && paymentMethod !== PaymentMethod.MOMO)) {
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				"paymentMethod is required and must be either 'COD' or 'MOMO'",
			);
		}

		const defaultAddress = await this.getUserDefaultAddress(userId);

		const product = await this.productRepository.findOne({
			where: { id: productId },
			relations: ["brand", "category"],
		});

		if (!product) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Product not found");
		}

		if (product.stock < quantity) {
			throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, `Chỉ còn ${product.stock} sản phẩm`);
		}

		const subtotalAmount = product.price * quantity;
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			undefined,
			undefined,
			defaultAddress.streetAddress,
			defaultAddress.district,
			defaultAddress.city,
		);
		const taxAmount = this.calculateTax(subtotalAmount);

		let discountAmount = 0;
		let appliedCoupon = null;

		if (couponCode) {
			const couponValidation = await this.couponService.validateCoupon(couponCode, userId, subtotalAmount, [
				{
					productId: product.id,
					categoryId: product.category?.id,
					brandId: product.brand?.id,
					quantity: quantity,
					price: product.price,
				},
			]);

			if (couponValidation.valid && couponValidation.coupon) {
				discountAmount = couponValidation.discount || 0;
				appliedCoupon = couponValidation.coupon;
				await this.couponService.reserveCouponUsage(couponCode, userId);
			} else {
				throw new ApiException(ErrorCode.BAD_REQUEST, `Invalid coupon: ${couponValidation.reason}`);
			}
		}

		const totalAmount = subtotalAmount + shippingFee + taxAmount - discountAmount;

		const orderNumber = await this.generateOrderNumber();

		const order = this.orderRepository.create({
			orderNumber,
			userId,
			subtotalAmount,
			shippingFee,
			taxAmount,
			discountAmount,
			totalAmount,
			totalItems: quantity,
			paymentMethod,
			shippingAddress: defaultAddress.streetAddress,
			shippingWard: defaultAddress.ward,
			shippingDistrict: defaultAddress.district,
			shippingCity: defaultAddress.city,
			shippingPhone: defaultAddress.recipientPhone,
			customerName: defaultAddress.recipientName,
			notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await this.orderRepository.save(order);

		const orderItem = this.orderItemRepository.create({
			orderId: savedOrder.id,
			productId: product.id,
			quantity,
			price: product.price,
			totalPrice: product.price * quantity,
			productName: product.name,
			productSku: product.sku,
			productImage: product.thumbnailImage,
			productSpecs: this.getProductSpecs(product),
		});

		await this.orderItemRepository.save(orderItem);

		await this.productRepository.update(
			{ id: productId },
			{
				stock: () => `stock - ${quantity}`,
				sold: () => `sold + ${quantity}`,
			},
		);

		try {
			await notificationService.createOrderNotification(
				userId,
				savedOrder.orderNumber,
				NotificationType.ORDER_CREATED,
			);
		} catch (error) {
			console.error("Failed to send buyNow order notification:", error);
		}

		try {
			const user = await this.userRepository.findOne({ where: { id: userId } });
			if (user && user.email) {
				const emailOrderData = {
					orderNumber: savedOrder.orderNumber,
					customerName: defaultAddress.recipientName,
					subtotalAmount: savedOrder.subtotalAmount,
					totalAmount: savedOrder.totalAmount,
					discountAmount: savedOrder.discountAmount,
					couponCode: appliedCoupon?.code || undefined,
					shippingFee: savedOrder.shippingFee,
					orderDate: new Date().toLocaleDateString("vi-VN"),
					productImage: product.thumbnailImage,
					productName: product.name,
				};

				await emailService.sendOrderConfirmation(user.email, emailOrderData);

				await this.orderRepository.update(
					{ id: savedOrder.id },
					{ emailSent: true, emailSentAt: new Date() },
				);
			}
		} catch (error) {
			console.error("Failed to send buyNow order confirmation email:", error);
		}

		if (paymentMethod === PaymentMethod.COD) {
			savedOrder.status = OrderStatus.CONFIRMED;
			savedOrder.paymentStatus = CommonPaymentStatus.PENDING;
			savedOrder.confirmedAt = new Date();
			await this.orderRepository.save(savedOrder);

			return OrderRes.formatBuyNowResponse(savedOrder, product);
		} else if (paymentMethod === PaymentMethod.MOMO) {
			try {
				const paymentUrl = await this.createMoMoPayment(savedOrder);

				const response = OrderRes.formatBuyNowResponse(savedOrder, product);
				return {
					...response,
					paymentUrl,
				};
			} catch (error) {
				console.error("Failed to create MoMo payment URL:", error);
				const response = OrderRes.formatBuyNowResponse(savedOrder, product);
				return {
					...response,
					error: "Không thể tạo link thanh toán MoMo. Vui lòng thử lại.",
				};
			}
		}

		return OrderRes.formatBuyNowResponse(savedOrder, product);
	}

	async createOrderFromSelectedItems(userId: string, orderData: CreateOrderFromSelectedItemsData) {
		const { cartItemIds, ...shippingData } = orderData;

		if (!cartItemIds || cartItemIds.length === 0) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Cart item IDs are required");
		}

		const cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items", "items.product", "items.product.brand", "items.product.category"],
		});

		if (!cart || !cart.items || cart.items.length === 0) {
			throw new ApiException(ErrorCode.CART_EMPTY, "Cart is empty");
		}

		const selectedItems = cart.items.filter((item) => cartItemIds.includes(item.id));

		if (selectedItems.length === 0) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "No valid cart items found for selected IDs");
		}

		if (selectedItems.length !== cartItemIds.length) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Some cart item IDs are invalid or not found");
		}

		for (const item of selectedItems) {
			if (item.product.stock < item.quantity) {
				throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, `Not enough stock for ${item.product.name}`);
			}
		}

		const subtotalAmount = selectedItems.reduce((sum, item) => {
			return this.roundToTwo(this.toNumber(sum) + this.toNumber(item.totalPrice));
		}, 0);
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			orderData.latitude,
			orderData.longitude,
			orderData.shippingAddress,
			orderData.shippingDistrict,
			orderData.shippingCity,
		);
		const taxAmount = this.calculateTax(subtotalAmount);

		let discountAmount = 0;
		let appliedCoupon = null;

		if (orderData.couponCode) {
			const couponValidation = await this.couponService.validateCoupon(
				orderData.couponCode,
				userId,
				subtotalAmount,
				selectedItems.map((item) => ({
					productId: item.productId,
					categoryId: item.product.category?.id,
					brandId: item.product.brand?.id,
					quantity: item.quantity,
					price: item.price,
				})),
			);


			if (couponValidation.valid && couponValidation.coupon) {
				discountAmount = couponValidation.discount || 0;
				appliedCoupon = couponValidation.coupon;
				await this.couponService.reserveCouponUsage(orderData.couponCode, userId);
			} else {
				throw new ApiException(ErrorCode.BAD_REQUEST, `Invalid coupon: ${couponValidation.reason}`);
			}
		} else {
		}

		const totalAmount = subtotalAmount + shippingFee + taxAmount - discountAmount;
		const totalItems = selectedItems.reduce((sum, item) => sum + item.quantity, 0);


		const orderNumber = await this.generateOrderNumber();

		const order = this.orderRepository.create({
			orderNumber,
			userId,
			subtotalAmount,
			shippingFee,
			taxAmount,
			discountAmount,
			totalAmount,
			totalItems,
			paymentMethod: orderData.paymentMethod,
			shippingAddress: orderData.shippingAddress,
			shippingWard: orderData.shippingWard,
			shippingDistrict: orderData.shippingDistrict,
			shippingCity: orderData.shippingCity,
			shippingPhone: orderData.shippingPhone,
			customerName: orderData.customerName,
			customerEmail: orderData.customerEmail,
			notes: orderData.notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await this.orderRepository.save(order);

		for (const cartItem of selectedItems) {
			const orderItem = this.orderItemRepository.create({
				orderId: savedOrder.id,
				productId: cartItem.productId,
				quantity: cartItem.quantity,
				price: cartItem.price,
				totalPrice: cartItem.totalPrice,
				productName: cartItem.product.name,
				productSku: cartItem.product.sku,
				productImage: cartItem.product.thumbnailImage,
				productSpecs: this.getProductSpecs(cartItem.product),
			});

			await this.orderItemRepository.save(orderItem);

			await this.productRepository.update(
				{ id: cartItem.productId },
				{
					stock: () => `stock - ${cartItem.quantity}`,
					sold: () => `sold + ${cartItem.quantity}`,
				},
			);

			await this.cartItemRepository.remove(cartItem);
		}

		await this.updateCartTotals(cart.id);

		try {
			await notificationService.createOrderNotification(
				userId,
				savedOrder.orderNumber,
				NotificationType.ORDER_CREATED,
			);
		} catch (error) {
			console.error("Failed to send order notification:", error);
		}

		try {
			const user = await this.userRepository.findOne({ where: { id: userId } });
			if (user && user.email) {
				const emailOrderData = {
					orderNumber: savedOrder.orderNumber,
					customerName: orderData.customerName,
					subtotalAmount: savedOrder.subtotalAmount,
					totalAmount: savedOrder.totalAmount,
					discountAmount: savedOrder.discountAmount,
					couponCode: appliedCoupon?.code || undefined,
					shippingFee: savedOrder.shippingFee,
					orderDate: new Date().toLocaleDateString("vi-VN"),
					productImage: selectedItems[0]?.product?.thumbnailImage,
					productName:
						selectedItems.length === 1
							? selectedItems[0]?.product?.name
							: `${selectedItems.length} sản phẩm`,
				};

				await emailService.sendOrderConfirmation(user.email, emailOrderData);
				await this.orderRepository.update(
					{ id: savedOrder.id },
					{ emailSent: true, emailSentAt: new Date() },
				);
			}
		} catch (error) {
			console.error("Failed to send order confirmation email:", error);
		}

		if (orderData.paymentMethod === PaymentMethod.COD) {
			savedOrder.status = OrderStatus.CONFIRMED;
			savedOrder.paymentStatus = CommonPaymentStatus.PENDING;
			savedOrder.confirmedAt = new Date();
			await this.orderRepository.save(savedOrder);

			return {
				order: await this.getOrderById(savedOrder.id),
				paymentUrl: null,
			};
		} else if (orderData.paymentMethod === PaymentMethod.MOMO) {
			try {
				const paymentUrl = await this.createMoMoPayment(savedOrder);

				return {
					order: await this.getOrderById(savedOrder.id),
					paymentUrl,
				};
			} catch (error) {
				console.error("Failed to create MoMo payment URL:", error);
				return {
					order: await this.getOrderById(savedOrder.id),
					paymentUrl: null,
					error: "Không thể tạo link thanh toán MoMo. Vui lòng thử lại.",
				};
			}
		}

		return {
			order: await this.getOrderById(savedOrder.id),
			paymentUrl: null,
		};
	}

	private roundToTwo(num: number): number {
		return parseFloat(num.toFixed(2));
	}

	private toNumber(value: any): number {
		if (typeof value === "number") return value;
		if (typeof value === "string") return parseFloat(value) || 0;
		return 0;
	}

	private async updateCartTotals(cartId: string) {
		const cart = await this.cartRepository.findOne({
			where: { id: cartId },
			relations: ["items"],
		});

		if (cart) {
			cart.totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
			cart.totalAmount = cart.items.reduce((sum, item) => {
				const itemTotal = this.toNumber(item.totalPrice);
				const currentSum = this.toNumber(sum as any);
				return this.roundToTwo(currentSum + itemTotal);
			}, 0);

			await this.cartRepository.save(cart);
		}
	}

	async getOrderById(orderId: string, userId?: string) {
		const queryBuilder = this.orderRepository
			.createQueryBuilder("order")
			.leftJoinAndSelect("order.items", "items")
			.leftJoinAndSelect("items.product", "product")
			.leftJoinAndSelect("order.user", "user")
			.where("order.id = :orderId", { orderId });

		if (userId) {
			queryBuilder.andWhere("order.userId = :userId", { userId });
		}

		const order = await queryBuilder.getOne();

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		return this.formatOrder(order);
	}

	async getOrderByNumber(orderNumber: string, userId?: string) {
		const queryBuilder = this.orderRepository
			.createQueryBuilder("order")
			.leftJoinAndSelect("order.items", "items")
			.leftJoinAndSelect("items.product", "product")
			.leftJoinAndSelect("order.user", "user")
			.where("order.orderNumber = :orderNumber", { orderNumber });

		if (userId) {
			queryBuilder.andWhere("order.userId = :userId", { userId });
		}

		const order = await queryBuilder.getOne();

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		return this.formatOrder(order);
	}

	async getUserOrders(userId?: string, status?: OrderStatus, page: number = 1, limit: number = 10) {
		const queryBuilder = this.orderRepository
			.createQueryBuilder("order")
			.leftJoinAndSelect("order.items", "items")
			.leftJoinAndSelect("items.product", "product")
			.orderBy("order.createdAt", "DESC");

		if (userId) {
			queryBuilder.where("order.userId = :userId", { userId });
		}

		if (status) {
			queryBuilder.andWhere("order.status = :status", { status });
		}

		const skip = (page - 1) * limit;
		queryBuilder.skip(skip).take(limit);

		const [orders, total] = await queryBuilder.getManyAndCount();

		return {
			orders: orders.map((order) => this.formatOrder(order)),
			pagination: {
				page,
				limit,
				total,
				totalPages: Math.ceil(total / limit),
			},
		};
	}

	async updateOrderStatus(orderId: string, status: OrderStatus) {
		const order = await this.orderRepository.findOne({ where: { id: orderId } });

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		const updateData: Partial<Order> = { status };

		const now = new Date();
		switch (status) {
			case OrderStatus.CONFIRMED:
				updateData.confirmedAt = now;
				break;
			case OrderStatus.SHIPPED:
				updateData.shippedAt = now;
				break;
			case OrderStatus.DELIVERED:
				updateData.deliveredAt = now;
				break;
			case OrderStatus.CANCELLED:
				updateData.cancelledAt = now;
				await this.restoreOrderStock(orderId);
				break;
		}

		await this.orderRepository.update({ id: orderId }, updateData);

		const statusNotificationTypes: Partial<Record<OrderStatus, NotificationType>> = {
			[OrderStatus.CONFIRMED]: NotificationType.ORDER_CONFIRMED,
			[OrderStatus.PROCESSING]: NotificationType.ORDER_CONFIRMED,
			[OrderStatus.SHIPPED]: NotificationType.ORDER_SHIPPED,
			[OrderStatus.DELIVERED]: NotificationType.ORDER_DELIVERED,
			[OrderStatus.CANCELLED]: NotificationType.ORDER_CANCELLED,
		};

		const notificationType = statusNotificationTypes[status];

		if (notificationType) {
			try {
				await notificationService.createOrderNotification(
					order.userId,
					order.orderNumber,
					notificationType,
				);
			} catch (error) {
				console.error("Failed to send order status notification:", error);
			}
		}

		return this.getOrderById(orderId);
	}

	async updatePaymentStatus(orderId: string, paymentStatus: CommonPaymentStatus) {
		const order = await this.orderRepository.findOne({ where: { id: orderId } });

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		await this.orderRepository.update({ id: orderId }, { paymentStatus });

		return this.getOrderById(orderId);
	}

	async cancelOrder(orderId: string, userId: string, reason?: string) {
		const order = await this.orderRepository.findOne({
			where: { id: orderId, userId },
			relations: ["items"],
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CONFIRMED) {
			throw new ApiException(
				ErrorCode.ORDER_CANNOT_CANCEL,
				`Cannot cancel order with status ${order.status}. Only PENDING or CONFIRMED orders can be cancelled.`,
			);
		}

		if (order.paymentStatus === CommonPaymentStatus.COMPLETED && order.paymentMethod === PaymentMethod.MOMO) {
			order.paymentStatus = CommonPaymentStatus.REFUNDED;
		}

		order.status = OrderStatus.CANCELLED;
		order.cancelledAt = new Date();
		order.cancelReason = reason || "Cancelled by customer";

		await this.orderRepository.save(order);

		await this.restoreOrderStock(orderId);

		try {
			await notificationService.createOrderNotification(
				userId,
				order.orderNumber,
				NotificationType.ORDER_CANCELLED,
			);
		} catch (error) {
			console.error("Failed to send cancellation notification:", error);
		}

		return {
			message: "Order cancelled successfully",
			order: await this.getOrderById(orderId),
		};
	}

	async updateShippingAddress(
		orderId: string,
		userId: string,
		addressData: {
			shippingAddress: string;
			shippingWard: string;
			shippingDistrict: string;
			shippingCity: string;
			shippingPhone: string;
			customerName: string;
			customerEmail?: string;
		},
	) {
		const order = await this.orderRepository.findOne({
			where: { id: orderId, userId },
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CONFIRMED) {
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				`Cannot update shipping address for order with status ${order.status}`,
			);
		}

		await this.orderRepository.update(
			{ id: orderId },
			{
				shippingAddress: addressData.shippingAddress,
				shippingWard: addressData.shippingWard,
				shippingDistrict: addressData.shippingDistrict,
				shippingCity: addressData.shippingCity,
				shippingPhone: addressData.shippingPhone,
				customerName: addressData.customerName,
				customerEmail: addressData.customerEmail,
			},
		);

		return {
			message: "Shipping address updated successfully",
			order: await this.getOrderById(orderId),
		};
	}

	async adminCancelOrder(orderId: string, reason: string) {
		const order = await this.orderRepository.findOne({
			where: { id: orderId },
			relations: ["items", "user"],
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (order.status === OrderStatus.DELIVERED) {
			throw new ApiException(
				ErrorCode.ORDER_CANNOT_CANCEL,
				"Cannot cancel delivered order. Please process refund instead.",
			);
		}

		if (order.status === OrderStatus.CANCELLED) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Order is already cancelled");
		}

		if (order.paymentStatus === CommonPaymentStatus.COMPLETED && order.paymentMethod === PaymentMethod.MOMO) {
			order.paymentStatus = CommonPaymentStatus.REFUNDED;
		}

		order.status = OrderStatus.CANCELLED;
		order.cancelledAt = new Date();
		order.cancelReason = reason;
		order.adminNotes = `Cancelled by admin: ${reason}`;

		await this.orderRepository.save(order);

		await this.restoreOrderStock(orderId);

		try {
			await notificationService.createOrderNotification(
				order.userId,
				order.orderNumber,
				NotificationType.ORDER_CANCELLED,
			);

			if (order.user?.email) {
				await emailService.sendOrderCancellationEmail(order.user.email, {
					orderNumber: order.orderNumber,
					customerName: order.customerName,
					reason: reason,
					totalAmount: order.totalAmount,
				});
			}
		} catch (error) {
			console.error("Failed to send cancellation notification:", error);
		}

		return {
			message: "Order cancelled by admin successfully",
			order: await this.getOrderById(orderId),
		};
	}

	async handleMoMoCallback(callbackData: any) {
		const { orderId, resultCode, message, transId } = callbackData;

		try {
			const isValidSignature = this.momoService.verifySignature(callbackData);
			if (!isValidSignature) {
				throw new ApiException(ErrorCode.INVALID_SIGNATURE, "Invalid MoMo signature");
			}

			const order = await this.orderRepository.findOne({
				where: { orderNumber: orderId },
				relations: ["coupon"],
			});

			if (!order) {
				throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
			}

			if (resultCode === 0 || resultCode === "0") {
				order.paymentStatus = CommonPaymentStatus.COMPLETED;
				order.paymentTransactionId = transId;
				order.status = OrderStatus.CONFIRMED;
				order.confirmedAt = new Date();

				if (order.couponId) {
					try {
						await this.couponService.applyCouponUsage(order.couponId, order.userId, order.id);
					} catch (error) {
						console.error("Coupon finalization error:", error);
					}
				}

				const savedOrder = await this.orderRepository.save(order);

				return {
					success: true,
					message: "Payment completed successfully",
					order: this.formatOrder(savedOrder),
				};
			} else {
				order.paymentStatus = CommonPaymentStatus.FAILED;
				order.status = OrderStatus.CANCELLED;
				order.cancelledAt = new Date();
				order.cancelReason = `Payment failed: ${message} (resultCode: ${resultCode})`;

				if (order.couponId) {
					try {
						await this.couponService.releaseReservedCoupon(order.couponId);
						order.couponId = null;
					} catch (error) {
						console.error("Coupon release error:", error);
					}
				}

				const savedOrder = await this.orderRepository.save(order);

				await this.restoreOrderStock(order.id);

				return {
					success: false,
					message: "Payment failed",
					order: this.formatOrder(savedOrder),
				};
			}
		} catch (error) {
			console.error("MoMo callback error:", error);
			throw new ApiException(ErrorCode.PAYMENT_ERROR, "Payment processing failed");
		}
	}

	async createMoMoPaymentForOrder(orderNumber: string, userId?: string) {
		const queryBuilder = this.orderRepository
			.createQueryBuilder("order")
			.where("order.orderNumber = :orderNumber", { orderNumber });

		if (userId) {
			queryBuilder.andWhere("order.userId = :userId", { userId });
		}

		const order = await queryBuilder.getOne();

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}


		if (order.status !== OrderStatus.PENDING) {
			console.error(`❌ Order ${orderNumber} not eligible - Status: ${order.status}`);
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				`Order ${orderNumber} is not eligible for payment. Current status: ${order.status}`,
			);
		}

		if (order.paymentMethod !== PaymentMethod.MOMO) {
			throw new ApiException(
				ErrorCode.BAD_REQUEST,
				`Order ${orderNumber} payment method is ${order.paymentMethod}, not MoMo`,
			);
		}

		try {
			const paymentUrl = await this.createMoMoPayment(order);


			return {
				orderNumber: order.orderNumber,
				orderId: order.id,
				paymentUrl,
				amount: order.totalAmount,
				status: order.status,
				message: "Payment URL created successfully. Complete payment to confirm order.",
			};
		} catch (error) {
			throw new ApiException(ErrorCode.PAYMENT_ERROR, `MoMo payment creation failed: ${error.message}`);
		}
	}

	private async generateOrderNumber(): Promise<string> {
		const now = new Date();
		const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
		const timeStr = now.getTime().toString().slice(-6);

		const orderNumber = `ORD${dateStr}${timeStr}`;

		const exists = await this.orderRepository.findOne({
			where: { orderNumber },
		});

		if (exists) {
			const random = Math.floor(Math.random() * 1000)
				.toString()
				.padStart(3, "0");
			return `${orderNumber}${random}`;
		}

		return orderNumber;
	}

	private async calculateShippingFeeWithLocation(
		amount: number,
		latitude?: number,
		longitude?: number,
		address?: string,
		district?: string,
		city?: string,
	): Promise<number> {
		try {
			if (latitude && longitude) {
				const shippingCalc = await shippingService.calculateShipping(latitude, longitude, amount);
				return shippingCalc.shippingFee;
			}

			if (address && district && city) {
				const coords = await shippingService.geocodeAddress(address, district, city);
				const shippingCalc = await shippingService.calculateShipping(coords.lat, coords.lng, amount);
				return shippingCalc.shippingFee;
			}

			if (amount >= 20000000) return 0;
			return 50000;
		} catch (error) {
			console.error("Shipping calculation error:", error);
			return amount >= 20000000 ? 0 : 50000;
		}
	}

	private calculateShippingFee(amount: number): number {
		if (amount >= 20000000) return 0;
		return 50000;
	}

	private calculateTax(amount: number): number {
		return 0;
	}

	private async restoreOrderStock(orderId: string) {
		const orderItems = await this.orderItemRepository.find({
			where: { orderId },
		});

		for (const item of orderItems) {
			await this.productRepository.update(
				{ id: item.productId },
				{
					stock: () => `stock + ${item.quantity}`,
					sold: () => `sold - ${item.quantity}`,
				},
			);
		}
	}

	private getProductSpecs(product: Product): string {
		return JSON.stringify({
			processor: product.processor,
			ram: product.ram,
			storage: product.storage,
			graphics: product.graphics,
			screenSize: product.screenSize,
			resolution: product.resolution,
		});
	}

	private formatOrder(order: Order) {
		return {
			id: order.id,
			orderNumber: order.orderNumber,
			status: order.status,
			paymentMethod: order.paymentMethod,
			paymentStatus: order.paymentStatus,
			paymentTransactionId: order.paymentTransactionId,
			subtotalAmount: parseFloat(order.subtotalAmount.toString()),
			shippingFee: parseFloat(order.shippingFee.toString()),
			taxAmount: parseFloat(order.taxAmount.toString()),
			discountAmount: parseFloat(order.discountAmount.toString()),
			totalAmount: parseFloat(order.totalAmount.toString()),
			totalItems: order.totalItems,
			shippingAddress: order.shippingAddress,
			shippingWard: order.shippingWard,
			shippingDistrict: order.shippingDistrict,
			shippingCity: order.shippingCity,
			shippingPhone: order.shippingPhone,
			customerName: order.customerName,
			customerEmail: order.customerEmail,
			notes: order.notes,
			adminNotes: order.adminNotes,
			trackingNumber: order.trackingNumber,
			shippingProvider: order.shippingProvider,
			confirmedAt: order.confirmedAt,
			shippedAt: order.shippedAt,
			deliveredAt: order.deliveredAt,
			cancelledAt: order.cancelledAt,
			emailSent: order.emailSent,
			emailSentAt: order.emailSentAt,
			items:
				order.items?.map((item) => ({
					id: item.id,
					quantity: item.quantity,
					price: parseFloat(item.price.toString()),
					totalPrice: parseFloat(item.totalPrice.toString()),
					productName: item.productName,
					productSku: item.productSku,
					productImage: item.productImage,
					productSpecs: item.productSpecs ? JSON.parse(item.productSpecs) : null,
					product: item.product
						? {
								id: item.product.id,
								name: item.product.name,
								slug: item.product.slug,
								thumbnailImage: item.product.thumbnailImage,
						  }
						: null,
				})) || [],
			createdAt: order.createdAt,
			updatedAt: order.updatedAt,
		};
	}

	async getUserDefaultAddress(userId: string): Promise<Address> {
		const defaultAddress = await this.addressRepository.findOne({
			where: { userId, isDefault: true },
		});

		if (!defaultAddress) {
			throw new ApiException(
				ErrorCode.NOT_FOUND,
				"Bạn chưa có địa chỉ giao hàng mặc định. Vui lòng thêm địa chỉ tại /api/users/addresses",
			);
		}

		return defaultAddress;
	}

	async confirmPaymentFromReturn(orderNumber: string, resultCode: string, userId?: string) {

		const order = await this.orderRepository.findOne({
			where: { orderNumber },
			relations: ["coupon"],
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (userId && order.userId !== userId) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Access denied");
		}

		if (order.status !== OrderStatus.PENDING && order.paymentStatus === CommonPaymentStatus.COMPLETED) {
			return {
				orderNumber: order.orderNumber,
				status: order.status,
				paymentStatus: order.paymentStatus,
				message: `Order is already ${order.status.toLowerCase()} and payment completed`,
			};
		}

		if (resultCode === "0" || parseInt(resultCode) === 0) {
			const updateData: Partial<Order> = {
				paymentStatus: CommonPaymentStatus.COMPLETED,
				paymentTransactionId: order.paymentTransactionId || `MOMO_RETURN_${Date.now()}`,
			};

			if (order.couponId) {
				try {
					await this.couponService.applyCouponUsage(order.couponId, order.userId, order.id);
				} catch (error) {
					console.error("Coupon finalization error:", error);
				}
			}

			Object.assign(order, updateData);
			const savedOrder = await this.orderRepository.save(order);


			try {
				await notificationService.createPaymentNotification(
					order.userId,
					order.orderNumber,
					true,
					order.totalAmount,
				);
			} catch (error) {
				console.error("Failed to send payment success notification:", error);
			}

			return {
				orderNumber: savedOrder.orderNumber,
				status: savedOrder.status,
				paymentStatus: savedOrder.paymentStatus,
				message: "Payment completed successfully. Order is pending confirmation.",
			};
		} else {
			const updateData: Partial<Order> = {
				status: OrderStatus.CANCELLED,
				paymentStatus: CommonPaymentStatus.FAILED,
				cancelledAt: new Date(),
				cancelReason: `Payment failed from return URL: resultCode ${resultCode}`,
			};

			if (order.couponId) {
				try {
					await this.couponService.releaseReservedCoupon(order.couponId);
					updateData.couponId = null;
				} catch (error) {
					console.error("Coupon release error:", error);
				}
			}

			Object.assign(order, updateData);
			const savedOrder = await this.orderRepository.save(order);
			await this.restoreOrderStock(order.id);


			try {
				await notificationService.createPaymentNotification(order.userId, order.orderNumber, false);
			} catch (error) {
				console.error("Failed to send payment failed notification:", error);
			}

			return {
				orderNumber: savedOrder.orderNumber,
				status: savedOrder.status,
				paymentStatus: savedOrder.paymentStatus,
				message: "Payment failed",
			};
		}
	}

	async resendOrderConfirmationEmail(
		orderNumber: string,
		userId?: string,
	): Promise<{ success: boolean; message: string }> {
		const order = await this.orderRepository.findOne({
			where: { orderNumber, ...(userId && { userId }) },
			relations: ["items", "items.product", "user"],
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (!order.user || !order.user.email) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "No email address found for this order");
		}

		try {
			let couponCode = undefined;
			if (order.couponId) {
				const coupon = await this.couponRepository.findOne({ where: { id: order.couponId } });
				couponCode = coupon?.code;
			}

			const emailOrderData = {
				orderNumber: order.orderNumber,
				customerName: order.customerName,
				subtotalAmount: order.subtotalAmount,
				totalAmount: order.totalAmount,
				discountAmount: order.discountAmount,
				couponCode: couponCode,
				shippingFee: order.shippingFee,
				orderDate: order.createdAt.toLocaleDateString("vi-VN"),
				productImage: order.items[0]?.product?.thumbnailImage,
				productName:
					order.items.length === 1 ? order.items[0]?.productName : `${order.items.length} sản phẩm`,
			};

			await emailService.sendOrderConfirmation(order.user.email, emailOrderData);

			await this.orderRepository.update({ id: order.id }, { emailSent: true, emailSentAt: new Date() });

			return {
				success: true,
				message: `Order confirmation email resent successfully to ${order.user.email}`,
			};
		} catch (error) {
			console.error("Failed to resend order confirmation email:", error);
			return {
				success: false,
				message: "Failed to resend order confirmation email",
			};
		}
	}

	async canConfirmCODOrder(orderNumber: string, userId?: string): Promise<boolean> {
		const order = await this.orderRepository.findOne({
			where: { orderNumber, ...(userId && { userId }) },
		});

		if (!order) return false;

		return (
			order.paymentMethod === PaymentMethod.COD &&
			order.status === OrderStatus.PENDING &&
			order.paymentStatus === CommonPaymentStatus.PENDING
		);
	}

	async confirmCODOrder(orderNumber: string, userId?: string): Promise<any> {
		const order = await this.orderRepository.findOne({
			where: { orderNumber, ...(userId && { userId }) },
		});

		if (!order) {
			throw new ApiException(ErrorCode.ORDER_NOT_FOUND, "Order not found");
		}

		if (order.paymentMethod !== PaymentMethod.COD) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Only COD orders can be confirmed this way");
		}

		if (order.status !== OrderStatus.PENDING) {
			throw new ApiException(ErrorCode.BAD_REQUEST, `Order is already ${order.status.toLowerCase()}`);
		}

		order.status = OrderStatus.CONFIRMED;
		order.paymentStatus = CommonPaymentStatus.COMPLETED;
		order.confirmedAt = new Date();
		order.paymentTransactionId = `COD_${Date.now()}`;

		await this.orderRepository.save(order);

		try {
			await notificationService.createOrderNotification(
				order.userId,
				order.orderNumber,
				NotificationType.ORDER_CONFIRMED,
			);
			await notificationService.createPaymentNotification(
				order.userId,
				order.orderNumber,
				true,
				order.totalAmount,
			);
		} catch (error) {
			console.error("Failed to send COD order confirmation notifications:", error);
		}

		return {
			orderNumber: order.orderNumber,
			status: order.status,
			paymentStatus: order.paymentStatus,
			message: "COD order confirmed successfully",
		};
	}

	private async createMoMoPayment(order: Order): Promise<string> {
		try {
			const amount = Math.round(order.totalAmount);


			const result = await this.momoService.createPayment({
				orderId: order.orderNumber,
				amount: amount,
				orderInfo: `Thanh toán đơn hàng #${order.orderNumber}`,
				redirectUrl: `${process.env.CLIENT_URL}/order-success?orderNumber=${order.orderNumber}`,
				ipnUrl: `${process.env.API_URL}/api/payment/momo/callback`,
			});

			if (result.resultCode === 0) {
				order.paymentTransactionId = result.orderId;
				await this.orderRepository.save(order);

				return result.payUrl;
			}

			throw new Error(result.message);
		} catch (error) {
			throw new ApiException(ErrorCode.PAYMENT_ERROR, `Payment creation failed: ${error.message}`);
		}
	}
}
