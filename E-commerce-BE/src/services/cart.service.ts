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
			// Use direct SQL insert to avoid TypeORM issues
			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			// Fetch the created cart
			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items", "items.product", "items.product.brand", "items.product.category"],
			});
		}

		return this.formatCart(cart);
	}

	async addToCart(userId: string, productId: string, quantity: number = 1) {
		console.log("🛒 addToCart called with userId:", userId, "productId:", productId);

		// Validate userId
		if (!userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "User ID is required");
		}

		// Validate product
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

		// Get or create cart
		let cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items"],
		});

		if (!cart) {
			console.log("🆕 Creating new cart for userId:", userId);
			console.log("📊 Parameters being passed:", [userId, 0, 0]);

			// Use direct SQL insert to avoid TypeORM issues
			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			// Fetch the created cart
			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items"],
			});
		}

		// Check if item already exists in cart
		let cartItem = await this.cartItemRepository.findOne({
			where: { cartId: cart.id, productId },
		});

		if (cartItem) {
			// Update existing item
			const newQuantity = cartItem.quantity + quantity;

			if (product.stock < newQuantity) {
				throw new ApiException(ErrorCode.INSUFFICIENT_STOCK, "Not enough stock available");
			}

			cartItem.quantity = newQuantity;
			cartItem.totalPrice = this.roundToTwo(this.toNumber(cartItem.price) * newQuantity);
		} else {
			// Create new item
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
		console.log("🛒 addMultipleToCart called with userId:", userId, "items:", items);

		// Validate userId
		if (!userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "User ID is required");
		}

		// Validate items array
		if (!items || !Array.isArray(items) || items.length === 0) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Items array is required and must not be empty");
		}

		// Validate each item
		for (const item of items) {
			if (!item.productId) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Product ID is required for all items");
			}
			if (!item.quantity || item.quantity <= 0) {
				throw new ApiException(ErrorCode.BAD_REQUEST, "Quantity must be greater than 0 for all items");
			}
		}

		// Get or create cart
		let cart = await this.cartRepository.findOne({
			where: { userId },
			relations: ["items"],
		});

		if (!cart) {
			// Use direct SQL insert to avoid TypeORM issues
			await this.cartRepository.query(
				"INSERT INTO carts (id, userId, totalAmount, totalItems, createdAt, updatedAt) VALUES (UUID(), ?, ?, ?, NOW(), NOW())",
				[userId, 0, 0],
			);

			// Fetch the created cart
			cart = await this.cartRepository.findOne({
				where: { userId },
				relations: ["items"],
			});
		}

		// Get all product IDs to fetch products in one query
		const productIds = items.map((item) => item.productId);
		const products = await this.productRepository.find({
			where: { id: In(productIds) },
			relations: ["brand", "category"],
		});

		// Create a map for quick lookup
		const productMap = new Map(products.map((p) => [p.id, p]));

		// Validate all products exist and check stock
		const errors: string[] = [];
		for (const item of items) {
			const product = productMap.get(item.productId);
			if (!product) {
				errors.push(`Product with ID ${item.productId} not found`);
				continue;
			}

			// Check existing quantity in cart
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

		// Process all items
		const cartItemsToSave: CartItem[] = [];

		for (const item of items) {
			const product = productMap.get(item.productId)!;
			let cartItem = await this.cartItemRepository.findOne({
				where: { cartId: cart.id, productId: item.productId },
			});

			if (cartItem) {
				// Update existing item
				cartItem.quantity += item.quantity;
				cartItem.totalPrice = this.roundToTwo(this.toNumber(cartItem.price) * cartItem.quantity);
				cartItemsToSave.push(cartItem);
			} else {
				// Create new item
				const newCartItem = new CartItem();
				newCartItem.cartId = cart.id;
				newCartItem.productId = item.productId;
				newCartItem.quantity = item.quantity;
				newCartItem.price = product.discountPrice || product.price;
				newCartItem.totalPrice = this.roundToTwo(this.toNumber(product.discountPrice || product.price) * item.quantity);
				cartItemsToSave.push(newCartItem);
			}
		}

		// Save all cart items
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
			// Convert to numbers to prevent string concatenation
			cart.totalAmount = cart.items.reduce((sum, item) => {
				const itemTotal = this.toNumber(item.totalPrice);
				const currentSum = this.toNumber(sum as any);
				return this.roundToTwo(currentSum + itemTotal);
			}, 0);

			await this.cartRepository.save(cart);
		}
	}

	/**
	 * Safely convert value to number, handling string decimals from database
	 */
	private toNumber(value: any): number {
		if (typeof value === "number") return value;
		if (typeof value === "string") return parseFloat(value) || 0;
		return 0;
	}

	/**
	 * Round to 2 decimal places to prevent floating point precision issues
	 */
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
