import { Repository, In } from "typeorm";
import AppDataSource from "../config/database";
import { Cart } from "../entities/Cart";
import { CartItem } from "../entities/CartItem";
import { Product } from "../entities/Product";
import { User } from "../entities/User";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export class CartService {
	private cartRepository: Repository<Cart>;
	private cartItemRepository: Repository<CartItem>;
	private productRepository: Repository<Product>;
	private userRepository: Repository<User>;

	constructor() {
		this.cartRepository = AppDataSource.getRepository(Cart);
		this.cartItemRepository = AppDataSource.getRepository(CartItem);
		this.productRepository = AppDataSource.getRepository(Product);
		this.userRepository = AppDataSource.getRepository(User);
	}

	async getOrCreateCart(userId: string) {
		let cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items", "items.product", "items.product.brand", "items.product.category"],
		});

		if (!cart) {
			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items", "items.product", "items.product.brand", "items.product.category"],
			});
		}

		return this.formatCart(cart);
	}

	async addToCart(userId: string, productId: string, quantity: number = 1) {

		if (!userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "User ID is required");
		}

		const product = await this.productRepository.findOne({
			where: { id: productId },
			relations: ["brand", "category"],
		});

		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		if (product.stock < quantity) {
			throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, "Not enough stock available");
		}

		let cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items"],
		});

		if (!cart) {

			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items"],
			});
		}

		let cartItem = await this.cartItemRepository.findOne({
			where: { cartId: cart.id, productId },
		});

		if (cartItem) {
			const newQuantity = cartItem.quantity + quantity;

			if (product.stock < newQuantity) {
				throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, "Not enough stock available");
			}

			cartItem.quantity = newQuantity;
			cartItem.totalPrice = this.roundToTwo(this.toNumber(cartItem.price) * newQuantity);
		} else {
			cartItem = new CartItem();
			cartItem.cartId = cart.id;
			cartItem.productId = productId;
			cartItem.quantity = quantity;
			cartItem.price = product.discountPrice || product.price;
			cartItem.totalPrice = this.roundToTwo(this.toNumber(product.discountPrice || product.price) * quantity);
		}

		await this.cartItemRepository.save(cartItem);
		await this.updateCartTotals(cart.id);

		return this.getOrCreateCart(userId);
	}

	async addMultipleToCart(userId: string, items: Array<{ productId: string; quantity: number }>) {

		if (!userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "User ID is required");
		}

		if (!items || !Array.isArray(items) || items.length === 0) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Items array is required and must not be empty");
		}

		for (const item of items) {
			if (!item.productId) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Product ID is required for all items");
			}
			if (!item.quantity || item.quantity <= 0) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Quantity must be greater than 0 for all items");
			}
		}

		let cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items"],
		});

		if (!cart) {
			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items"],
			});
		}

		const productIds = items.map((item) => item.productId);
		const products = await this.productRepository.find({
			where: { id: In(productIds) },
			relations: ["brand", "category"],
		});

		const productMap = new Map(products.map((p) => [p.id, p]));

		const errors: string[] = [];
		for (const item of items) {
			const product = productMap.get(item.productId);
			if (!product) {
				errors.push(`Product with ID ${item.productId} not found`);
				continue;
			}

			const existingCartItem = cart.items.find((ci) => ci.productId === item.productId);
			const currentCartQuantity = existingCartItem ? existingCartItem.quantity : 0;
			const newTotalQuantity = currentCartQuantity + item.quantity;

			if (product.stock < newTotalQuantity) {
				errors.push(`Not enough stock for product ${product.name} (available: ${product.stock}, requested: ${newTotalQuantity})`);
			}
		}

		if (errors.length > 0) {
			throw new ApiException(ErrorCode.BAD_REQUEST, errors.join("; "));
		}

		const cartItemsToSave: CartItem[] = [];

		for (const item of items) {
			const product = productMap.get(item.productId)!;
			let cartItem = await this.cartItemRepository.findOne({
				where: { cartId: cart.id, productId: item.productId },
			});

			if (cartItem) {
				cartItem.quantity += item.quantity;
				cartItem.totalPrice = this.roundToTwo(this.toNumber(cartItem.price) * cartItem.quantity);
				cartItemsToSave.push(cartItem);
			} else {
				const newCartItem = new CartItem();
				newCartItem.cartId = cart.id;
				newCartItem.productId = item.productId;
				newCartItem.quantity = item.quantity;
				newCartItem.price = product.discountPrice || product.price;
				newCartItem.totalPrice = this.roundToTwo(this.toNumber(product.discountPrice || product.price) * item.quantity);
				cartItemsToSave.push(newCartItem);
			}
		}

		await this.cartItemRepository.save(cartItemsToSave);
		await this.updateCartTotals(cart.id);

		return this.getOrCreateCart(userId);
	}

	async updateCartItem(userId: string, itemId: string, quantity: number) {
		const cartItem = await this.cartItemRepository.findOne({
			where: { id: itemId },
			relations: ["cart", "product"],
		});

		if (!cartItem || cartItem.cart.userId !== userId) {
			throw new ApiException(ErrorCode.CART_ITEM_NOT_FOUND, "Cart item not found");
		}

		if (quantity <= 0) {
			return this.removeFromCart(userId, itemId);
		}

		if (cartItem.product.stock < quantity) {
			throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, "Not enough stock available");
		}

		cartItem.quantity = quantity;
		cartItem.totalPrice = this.roundToTwo(this.toNumber(cartItem.price) * quantity);

		await this.cartItemRepository.save(cartItem);
		await this.updateCartTotals(cartItem.cartId);

		return this.getOrCreateCart(userId);
	}

	async removeFromCart(userId: string, itemId: string) {
		const cartItem = await this.cartItemRepository.findOne({
			where: { id: itemId },
			relations: ["cart"],
		});

		if (!cartItem || cartItem.cart.userId !== userId) {
			throw new ApiException(ErrorCode.CART_ITEM_NOT_FOUND, "Cart item not found");
		}

		const cartId = cartItem.cartId;
		await this.cartItemRepository.remove(cartItem);
		await this.updateCartTotals(cartId);

		return this.getOrCreateCart(userId);
	}

	async clearCart(userId: string) {
		const cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items"],
		});

		if (cart && cart.items.length > 0) {
			await this.cartItemRepository.remove(cart.items);
			await this.updateCartTotals(cart.id);
		}

		return this.getOrCreateCart(userId);
	}

	async getCartSummary(userId: string) {
		const cart = await this.getOrCreateCart(userId);

		return {
			totalItems: cart.totalItems,
			totalAmount: cart.totalAmount,
			itemCount: cart.items.length,
		};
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

	private toNumber(value: any): number {
		if (typeof value === "number") return value;
		if (typeof value === "string") return parseFloat(value) || 0;
		return 0;
	}

	private roundToTwo(num: number): number {
		return parseFloat(num.toFixed(2));
	}

	private formatCart(cart: Cart) {
		return {
			id: cart.id,
			totalItems: cart.totalItems,
			totalAmount: cart.totalAmount,
			items:
				cart.items?.map((item) => ({
					id: item.id,
					quantity: item.quantity,
					price: item.price,
					totalPrice: item.totalPrice,
					product: {
						id: item.product.id,
						name: item.product.name,
						sku: item.product.sku,
						slug: item.product.slug,
						thumbnailImage: item.product.thumbnailImage,
						stock: item.product.stock,
						brand: {
							id: item.product.brand.id,
							name: item.product.brand.name,
						},
						category: {
							id: item.product.category.id,
							name: item.product.category.name,
						},
					},
				})) || [],
			createdAt: cart.createdAt,
			updatedAt: cart.updatedAt,
		};
	}
}
