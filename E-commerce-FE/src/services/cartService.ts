import api from "./api";

export interface CartItem {
	id: string;
	quantity: number;
	price: string;
	totalPrice: string;
	selected?: boolean; // For checkout selection
	product: {
		id: string;
		name: string;
		sku: string;
		slug: string;
		thumbnailImage: string | null;
		stock: number;
		brand: {
			id: string;
			name: string;
		};
		category: {
			id: string;
			name: string;
		};
	};
}

export interface Cart {
	id: string;
	totalItems: number;
	totalAmount: string;
	items: CartItem[];
	createdAt: string;
	updatedAt: string;
}

class CartService {
	async getCart(): Promise<Cart> {
		const response = await api.get("/cart");
		return response.data.data;
	}

	async addToCart(productId: string, quantity: number = 1): Promise<Cart> {
		const response = await api.post("/cart/items", {
			productId,
			quantity,
		});
		return response.data.data;
	}

	async updateCartItem(itemId: string, quantity: number): Promise<Cart> {
		const response = await api.put(`/cart/items/${itemId}`, {
			quantity,
		});
		return response.data.data;
	}

	async removeFromCart(itemId: string): Promise<Cart> {
		const response = await api.delete(`/cart/items/${itemId}`);
		return response.data.data;
	}

	async clearCart(): Promise<void> {
		await api.delete("/cart/clear");
	}

	// Checkout methods
	async checkout(shippingAddress: any, paymentMethod: string): Promise<any> {
		const response = await api.post("/cart/checkout", {
			shippingAddress,
			paymentMethod,
		});
		return response.data.data;
	}
}

export const cartService = new CartService();
