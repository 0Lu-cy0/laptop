import { Repository, In, EntityManager } from "typeorm";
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
	shippingDistrict?: string | null;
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

/**
 * Chuẩn hoá district khi tạo/cập nhật đơn: cơ cấu hành chính 2 cấp (từ
 * 01/07/2025) không còn cấp huyện — địa chỉ kiểu G1 không có district.
 * Mọi giá trị thiếu/rỗng và cầu nối tạm phía FE ("Không áp dụng") đều
 * được coi là không có district và lưu NULL, nhất quán Address.district.
 */
export function normalizeShippingDistrict(value?: string | null): string | null {
	if (value === undefined || value === null) return null;
	const trimmed = value.trim();
	if (!trimmed || trimmed === "Không áp dụng") return null;
	return trimmed;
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

	/**
	 * Ma trận chuyển trạng thái đơn (A7) — nguồn chân lý DUY NHẤT cho mọi
	 * endpoint đổi trạng thái (admin đổi trạng thái thường, khách huỷ,
	 * admin huỷ). Vòng đời hợp lệ:
	 *   PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED
	 *   Huỷ (CANCELLED) chỉ từ PENDING / CONFIRMED.
	 * Trước đây endpoint đổi trạng thái thường không kiểm tra gì, cho
	 * phép DELIVERED -> CANCELLED (vòng qua guard của endpoint huỷ chuyên
	 * dụng, hoàn kho trái phép) và DELIVERED -> PENDING (sinh thông báo
	 * "đã giao" trùng lần 2).
	 */
	private static readonly ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
		[OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
		[OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
		[OrderStatus.PROCESSING]: [OrderStatus.SHIPPED],
		[OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
		[OrderStatus.DELIVERED]: [],
		[OrderStatus.CANCELLED]: [],
	};

	private assertOrderStatusTransition(order: Order, target: OrderStatus): void {
		if (order.status === target) return;

		const allowed = OrderService.ORDER_STATUS_TRANSITIONS[order.status] || [];
		if (allowed.includes(target)) return;

		if (target === OrderStatus.CANCELLED) {
			if (order.status === OrderStatus.DELIVERED) {
				throw new ApiException(
					ErrorCode.ORDER_CANNOT_CANCEL,
					"Cannot cancel delivered order. Please process refund instead.",
				);
			}
			throw new ApiException(
				ErrorCode.ORDER_CANNOT_CANCEL,
				`Cannot cancel order with status ${order.status}. Only PENDING or CONFIRMED orders can be cancelled.`,
			);
		}

		throw new ApiException(
			ErrorCode.BAD_REQUEST,
			`Cannot change order status from ${order.status} to ${target}.`,
		);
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
		const shippingDistrict = normalizeShippingDistrict(orderData.shippingDistrict);
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			orderData.latitude,
			orderData.longitude,
			orderData.shippingAddress,
			shippingDistrict,
			orderData.shippingCity,
			orderData.shippingWard,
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
				// Lượt dùng được ghi trong transaction tạo đơn bên dưới
				// (recordCouponUsageInTransaction) — không reserve ngoài nữa.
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
			shippingDistrict,
			shippingCity: orderData.shippingCity,
			shippingPhone: orderData.shippingPhone,
			customerName: orderData.customerName,
			customerEmail: orderData.customerEmail,
			notes: orderData.notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await AppDataSource.transaction(async (manager) => {
			const txOrderRepository = manager.getRepository(Order);
			const txOrderItemRepository = manager.getRepository(OrderItem);
			const txCartItemRepository = manager.getRepository(CartItem);
			const txCartRepository = manager.getRepository(Cart);

			const createdOrder = await txOrderRepository.save(order);

			if (appliedCoupon) {
				await this.couponService.recordCouponUsageInTransaction(
					manager,
					appliedCoupon,
					userId,
					createdOrder.id,
				);
			}

			for (const cartItem of cart.items) {
				const orderItem = txOrderItemRepository.create({
					orderId: createdOrder.id,
					productId: cartItem.productId,
					quantity: cartItem.quantity,
					price: cartItem.price,
					totalPrice: cartItem.totalPrice,
					productName: cartItem.product.name,
					productSku: cartItem.product.sku,
					productImage: cartItem.product.thumbnailImage,
					productSpecs: this.getProductSpecs(cartItem.product),
				});

				await txOrderItemRepository.save(orderItem);

				await this.decrementProductStock(
					manager,
					cartItem.productId,
					cartItem.quantity,
					`Not enough stock for ${cartItem.product.name}`,
				);
			}

			await txCartItemRepository.delete({ cartId: cart.id });

			await txCartRepository.update(
				{ id: cart.id },
				{
					totalAmount: 0,
					totalItems: 0,
				},
			);

			return createdOrder;
		});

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

				// Non-blocking: checkout không chờ mail (mail treo từng chặn
				// 120s); lỗi mail đã log bên trong sendOrderConfirmation, .catch
				// này chỉ phòng trường hợp service throw trong tương lai.
				emailService.sendOrderConfirmation(user.email, emailOrderData).catch((error) =>
					console.error("Failed to send order confirmation email:", error),
				);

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
		const shippingDistrict = normalizeShippingDistrict(defaultAddress.district);
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			undefined,
			undefined,
			defaultAddress.streetAddress,
			shippingDistrict,
			defaultAddress.city,
			defaultAddress.ward,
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
				// Lượt dùng được ghi trong transaction tạo đơn bên dưới
				// (recordCouponUsageInTransaction) — không reserve ngoài nữa.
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
			shippingDistrict,
			shippingCity: defaultAddress.city,
			shippingPhone: defaultAddress.recipientPhone,
			customerName: defaultAddress.recipientName,
			notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await AppDataSource.transaction(async (manager) => {
			const txOrderRepository = manager.getRepository(Order);
			const txOrderItemRepository = manager.getRepository(OrderItem);

			const createdOrder = await txOrderRepository.save(order);

			if (appliedCoupon) {
				await this.couponService.recordCouponUsageInTransaction(
					manager,
					appliedCoupon,
					userId,
					createdOrder.id,
				);
			}

			const orderItem = txOrderItemRepository.create({
				orderId: createdOrder.id,
				productId: product.id,
				quantity,
				price: product.price,
				totalPrice: product.price * quantity,
				productName: product.name,
				productSku: product.sku,
				productImage: product.thumbnailImage,
				productSpecs: this.getProductSpecs(product),
			});

			await txOrderItemRepository.save(orderItem);

			await this.decrementProductStock(manager, productId, quantity, `Chỉ còn ${product.stock} sản phẩm`);

			if (paymentMethod === PaymentMethod.COD) {
				createdOrder.status = OrderStatus.CONFIRMED;
				createdOrder.paymentStatus = CommonPaymentStatus.PENDING;
				createdOrder.confirmedAt = new Date();
				await txOrderRepository.save(createdOrder);
			}

			return createdOrder;
		});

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

				// Non-blocking: checkout không chờ mail (mail treo từng chặn
				// 120s); lỗi mail đã log bên trong sendOrderConfirmation, .catch
				// này chỉ phòng trường hợp service throw trong tương lai.
				emailService.sendOrderConfirmation(user.email, emailOrderData).catch((error) =>
					console.error("Failed to send order confirmation email:", error),
				);

				await this.orderRepository.update(
					{ id: savedOrder.id },
					{ emailSent: true, emailSentAt: new Date() },
				);
			}
		} catch (error) {
			console.error("Failed to send buyNow order confirmation email:", error);
		}

		if (paymentMethod === PaymentMethod.COD) {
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
		const shippingDistrict = normalizeShippingDistrict(orderData.shippingDistrict);
		const shippingFee = await this.calculateShippingFeeWithLocation(
			subtotalAmount,
			orderData.latitude,
			orderData.longitude,
			orderData.shippingAddress,
			shippingDistrict,
			orderData.shippingCity,
			orderData.shippingWard,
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
				// Lượt dùng được ghi trong transaction tạo đơn bên dưới
				// (recordCouponUsageInTransaction) — không reserve ngoài nữa.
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
			shippingDistrict,
			shippingCity: orderData.shippingCity,
			shippingPhone: orderData.shippingPhone,
			customerName: orderData.customerName,
			customerEmail: orderData.customerEmail,
			notes: orderData.notes,
			couponId: appliedCoupon?.id || null,
		});

		const savedOrder = await AppDataSource.transaction(async (manager) => {
			const txOrderRepository = manager.getRepository(Order);
			const txOrderItemRepository = manager.getRepository(OrderItem);
			const txCartItemRepository = manager.getRepository(CartItem);

			const createdOrder = await txOrderRepository.save(order);

			if (appliedCoupon) {
				await this.couponService.recordCouponUsageInTransaction(
					manager,
					appliedCoupon,
					userId,
					createdOrder.id,
				);
			}

			for (const cartItem of selectedItems) {
				const orderItem = txOrderItemRepository.create({
					orderId: createdOrder.id,
					productId: cartItem.productId,
					quantity: cartItem.quantity,
					price: cartItem.price,
					totalPrice: cartItem.totalPrice,
					productName: cartItem.product.name,
					productSku: cartItem.product.sku,
					productImage: cartItem.product.thumbnailImage,
					productSpecs: this.getProductSpecs(cartItem.product),
				});

				await txOrderItemRepository.save(orderItem);

				await this.decrementProductStock(
					manager,
					cartItem.productId,
					cartItem.quantity,
					`Not enough stock for ${cartItem.product.name}`,
				);

				await txCartItemRepository.remove(cartItem);
			}

			await this.updateCartTotals(cart.id, manager);

			if (orderData.paymentMethod === PaymentMethod.COD) {
				createdOrder.status = OrderStatus.CONFIRMED;
				createdOrder.paymentStatus = CommonPaymentStatus.PENDING;
				createdOrder.confirmedAt = new Date();
				await txOrderRepository.save(createdOrder);
			}

			return createdOrder;
		});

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

				// Non-blocking: checkout không chờ mail (mail treo từng chặn
				// 120s); lỗi mail đã log bên trong sendOrderConfirmation, .catch
				// này chỉ phòng trường hợp service throw trong tương lai.
				emailService.sendOrderConfirmation(user.email, emailOrderData).catch((error) =>
					console.error("Failed to send order confirmation email:", error),
				);
				await this.orderRepository.update(
					{ id: savedOrder.id },
					{ emailSent: true, emailSentAt: new Date() },
				);
			}
		} catch (error) {
			console.error("Failed to send order confirmation email:", error);
		}

		if (orderData.paymentMethod === PaymentMethod.COD) {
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

	/**
	 * Trừ kho NGUYÊN TỬ trong transaction tạo đơn: UPDATE có điều kiện
	 * stock >= quantity ngay ở tầng DB, kiểm tra số dòng bị ảnh hưởng.
	 * Không đủ hàng -> throw INSUFFICIENT_STOCK, transaction rollback toàn bộ
	 * (không còn trạng thái dở dang, không thể trừ âm kho khi tranh chấp).
	 */
	private async decrementProductStock(
		manager: EntityManager,
		productId: string,
		quantity: number,
		insufficientStockMessage: string,
	): Promise<void> {
		const result = await manager
			.createQueryBuilder()
			.update(Product)
			.set({
				stock: () => `stock - ${quantity}`,
				sold: () => `sold + ${quantity}`,
			})
			.where("id = :id AND stock >= :quantity", { id: productId, quantity })
			.execute();

		if (!result.affected) {
			throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, insufficientStockMessage);
		}
	}

	private async updateCartTotals(cartId: string, manager?: EntityManager) {
		const cartRepository = manager ? manager.getRepository(Cart) : this.cartRepository;
		const cart = await cartRepository.findOne({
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

			await cartRepository.save(cart);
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

		this.assertOrderStatusTransition(order, status);

		// Đặt lại đúng trạng thái hiện tại: no-op — không ghi lại mốc thời
		// gian, không gửi thông báo trùng.
		if (order.status === status) {
			return this.getOrderById(orderId);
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
				break;
		}

		if (status === OrderStatus.CANCELLED) {
			await this.transitionOrderToCancelled(orderId, { cancelledAt: now });
		} else {
			await this.orderRepository.update({ id: orderId }, updateData);
		}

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
				// D11: PROCESSING dùng chung type ORDER_CONFIRMED trong bản đồ
				// producer, nhưng tiêu đề/thân phải đúng sự kiện "đang chuẩn bị".
				const isProcessing = status === OrderStatus.PROCESSING;
				await notificationService.createOrderNotification(
					order.userId,
					order.orderNumber,
					notificationType,
					isProcessing ? `Đơn hàng #${order.orderNumber} đang được chuẩn bị` : undefined,
					isProcessing ? "Đơn hàng đang được chuẩn bị" : undefined,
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

		this.assertOrderStatusTransition(order, OrderStatus.CANCELLED);

		const cancelUpdates: Partial<Order> = {
			cancelledAt: new Date(),
			cancelReason: reason || "Cancelled by customer",
		};

		if (order.paymentStatus === CommonPaymentStatus.COMPLETED && order.paymentMethod === PaymentMethod.MOMO) {
			cancelUpdates.paymentStatus = CommonPaymentStatus.REFUNDED;
		}

		const transitioned = await this.transitionOrderToCancelled(orderId, cancelUpdates);

		if (!transitioned) {
			throw new ApiException(ErrorCode.ORDER_CANNOT_CANCEL, "Order has already been cancelled");
		}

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
			shippingDistrict?: string | null;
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

		const shippingDistrict = normalizeShippingDistrict(addressData.shippingDistrict);
		const newShippingFee = await this.calculateShippingFeeWithLocation(
			this.toNumber(order.subtotalAmount),
			undefined,
			undefined,
			addressData.shippingAddress,
			shippingDistrict,
			addressData.shippingCity,
			addressData.shippingWard,
		);
		const newTotalAmount = this.roundToTwo(
			this.toNumber(order.subtotalAmount) +
				newShippingFee +
				this.toNumber(order.taxAmount) -
				this.toNumber(order.discountAmount),
		);

		await this.orderRepository.update(
			{ id: orderId },
			{
				shippingAddress: addressData.shippingAddress,
				shippingWard: addressData.shippingWard,
				shippingDistrict,
				shippingCity: addressData.shippingCity,
				shippingPhone: addressData.shippingPhone,
				customerName: addressData.customerName,
				customerEmail: addressData.customerEmail,
				shippingFee: newShippingFee,
				totalAmount: newTotalAmount,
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

		this.assertOrderStatusTransition(order, OrderStatus.CANCELLED);

		const cancelUpdates: Partial<Order> = {
			cancelledAt: new Date(),
			cancelReason: reason,
			adminNotes: `Cancelled by admin: ${reason}`,
		};

		if (order.paymentStatus === CommonPaymentStatus.COMPLETED && order.paymentMethod === PaymentMethod.MOMO) {
			cancelUpdates.paymentStatus = CommonPaymentStatus.REFUNDED;
		}

		const transitioned = await this.transitionOrderToCancelled(orderId, cancelUpdates);

		if (!transitioned) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Order is already cancelled");
		}

		try {
			await notificationService.createOrderNotification(
				order.userId,
				order.orderNumber,
				NotificationType.ORDER_CANCELLED,
			);

			if (order.user?.email) {
				// Non-blocking: hủy đơn không chờ mail (mail treo từng chặn
				// 120s, nay 15s); lỗi mail đã log bên trong
				// sendOrderCancellationEmail, .catch này chỉ phòng trường
				// hợp service throw trong tương lai.
				emailService.sendOrderCancellationEmail(order.user.email, {
					orderNumber: order.orderNumber,
					customerName: order.customerName,
					reason: reason,
					totalAmount: order.totalAmount,
				}).catch((error) =>
					console.error("Failed to send cancellation email:", error),
				);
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

			if ((resultCode === 0 || resultCode === "0") && order.status === OrderStatus.CANCELLED) {
				console.warn(
					`[MoMo IPN] Bỏ qua callback thành công cho đơn ${order.orderNumber} vì đơn đã CANCELLED (transId: ${transId})`,
				);
				return {
					success: false,
					message: "Order already cancelled; success callback ignored",
					order: this.formatOrder(order),
				};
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
				const transitioned = await this.transitionOrderToCancelled(order.id, {
					paymentStatus: CommonPaymentStatus.FAILED,
					cancelledAt: new Date(),
					cancelReason: `Payment failed: ${message} (resultCode: ${resultCode})`,
				});

				if (!transitioned) {
					console.warn(
						`[MoMo IPN] Callback thất bại trùng cho đơn ${order.orderNumber}; bỏ qua hoàn kho (đã hoàn ở lần huỷ trước)`,
					);
					const currentOrder = await this.orderRepository.findOne({ where: { id: order.id } });
					return {
						success: false,
						message: "Payment failed",
						order: this.formatOrder(currentOrder || order),
					};
				}

				// Lượt coupon đã được nhả ngay trong transitionOrderToCancelled ở trên (A6).

				const updatedOrder = await this.orderRepository.findOne({ where: { id: order.id } });

				return {
					success: false,
					message: "Payment failed",
					order: this.formatOrder(updatedOrder || order),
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
		district?: string | null,
		city?: string,
		ward?: string | null,
	): Promise<number> {
		try {
			if (latitude && longitude) {
				const shippingCalc = await shippingService.calculateShipping(latitude, longitude, amount);
				return shippingCalc.shippingFee;
			}

			// Địa chỉ kiểu G1 không còn district: geocode fallback theo ward/city
			// thay vì bỏ qua tính phí theo vị trí.
			if (address && city) {
				const coords = await shippingService.geocodeAddress(address, district, city, ward);
				const shippingCalc = await shippingService.calculateShipping(coords.lat, coords.lng, amount);
				return shippingCalc.shippingFee;
			}

			return this.fallbackShippingFee(amount);
		} catch (error) {
			console.error("Shipping calculation error:", error);
			return this.fallbackShippingFee(amount);
		}
	}

	/**
	 * Phí ship dự phòng khi không tính được theo vị trí — dùng CHUNG chính
	 * sách với nhánh chính trong shipping.service: miễn phí khi subtotal
	 * >= ngưỡng freeship (mặc định 5.000.000₫, env FREE_SHIPPING_THRESHOLD),
	 * ngược lại tính bậc phí cao nhất của bảng phí chuẩn (80.000₫).
	 */
	private fallbackShippingFee(amount: number): number {
		const freeShippingThreshold = parseFloat(process.env.FREE_SHIPPING_THRESHOLD || "5000000");
		if (amount >= freeShippingThreshold) return 0;
		return 80000;
	}

	private calculateShippingFee(amount: number): number {
		return this.fallbackShippingFee(amount);
	}

	private calculateTax(amount: number): number {
		return 0;
	}

	/**
	 * Cơ chế THỐNG NHẤT chuyển đơn sang CANCELLED + hoàn kho (dùng cho mọi
	 * đường huỷ: user huỷ, admin huỷ, admin đổi trạng thái, MoMo IPN fail,
	 * MoMo return fail, sweep hết hạn). Hoàn kho chỉ xảy ra ĐÚNG MỘT LẦN cho
	 * mỗi đơn: khi đơn CHUYỂN vào CANCELLED từ trạng thái chưa-CANCELLED.
	 * Điều kiện nằm ngay trong câu UPDATE (status <> CANCELLED) ở tầng DB
	 * nên kể cả hai kênh chạy song song cũng không thể hoàn kho hai lần.
	 * Trả về true nếu lần gọi này thực sự chuyển trạng thái (và đã hoàn kho).
	 */
	private async transitionOrderToCancelled(orderId: string, updates: Partial<Order>): Promise<boolean> {
		const orderBefore = await this.orderRepository.findOne({
			where: { id: orderId },
			select: ["id", "couponId"],
		});

		const result = await this.orderRepository
			.createQueryBuilder()
			.update(Order)
			.set({ ...updates, status: OrderStatus.CANCELLED })
			.where("id = :id AND status != :cancelledStatus", {
				id: orderId,
				cancelledStatus: OrderStatus.CANCELLED,
			})
			.execute();

		if (!result.affected) {
			return false;
		}

		await this.restoreOrderStock(orderId);

		// Nhả lượt coupon đã ghi lúc tạo đơn (A6): đơn bị huỷ thì lượt
		// dùng không còn tính vào hạn mức của user / toàn cục. Mọi đường
		// huỷ đều qua đây nên release xảy ra đúng một lần, cùng điều kiện
		// chống trùng với hoàn kho ở trên.
		if (orderBefore?.couponId) {
			try {
				await this.couponService.releaseCouponUsageForOrder(orderId, orderBefore.couponId);
			} catch (error) {
				console.error("Coupon release on cancel error:", error);
			}
		}

		return true;
	}

	/**
	 * Bản public của cơ chế huỷ thống nhất, dành cho các service khác
	 * (hiện tại: orderExpiry.service dùng để tự huỷ đơn MoMo treo).
	 */
	async cancelOrderWithStockRestore(orderId: string, updates: Partial<Order>): Promise<boolean> {
		return this.transitionOrderToCancelled(orderId, updates);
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
					sold: () => `GREATEST(sold - ${item.quantity}, 0)`,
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
			if (order.status === OrderStatus.CANCELLED) {
				console.warn(
					`[MoMo return] Bỏ qua xác nhận thành công cho đơn ${order.orderNumber} vì đơn đã CANCELLED`,
				);
				return {
					orderNumber: order.orderNumber,
					status: order.status,
					paymentStatus: order.paymentStatus,
					message: "Order already cancelled; payment confirmation ignored",
				};
			}

			const alreadyCompleted = order.paymentStatus === CommonPaymentStatus.COMPLETED;

			// Đồng bộ với đường IPN (handleMoMoCallback): thanh toán thành
			// công phải XÁC NHẬN đơn (status → CONFIRMED + confirmedAt),
			// không chỉ đặt paymentStatus — trước đây đơn đã trả tiền vẫn
			// kẹt PENDING và còn tạo thêm được URL thanh toán (trả trùng).
			const updateData: Partial<Order> = {
				paymentStatus: CommonPaymentStatus.COMPLETED,
				status: OrderStatus.CONFIRMED,
				confirmedAt: order.confirmedAt || new Date(),
				paymentTransactionId: order.paymentTransactionId || `MOMO_RETURN_${Date.now()}`,
			};

			// Chỉ chốt coupon khi đây là lần hoàn tất thanh toán đầu tiên
			// (idempotent — gọi lặp không ghi usage hai lần).
			if (order.couponId && !alreadyCompleted) {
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
				message: "Payment completed successfully",
			};
		} else {
			const transitioned = await this.transitionOrderToCancelled(order.id, {
				paymentStatus: CommonPaymentStatus.FAILED,
				cancelledAt: new Date(),
				cancelReason: `Payment failed from return URL: resultCode ${resultCode}`,
			});

			if (transitioned) {
				// Lượt coupon đã được nhả ngay trong transitionOrderToCancelled ở trên (A6).
			} else {
				console.warn(
					`[MoMo return] Xác nhận thất bại trùng cho đơn ${order.orderNumber}; bỏ qua hoàn kho (đã hoàn ở lần huỷ trước)`,
				);
			}

			const savedOrder = (await this.orderRepository.findOne({ where: { id: order.id } })) || order;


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
