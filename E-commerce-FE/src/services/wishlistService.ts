import api from "./api";
import { Product } from "../types";

export interface WishlistItem {
	id: string;
	productId: string;
	createdAt: string;
	product: Product;
}

export interface WishlistData {
	items: WishlistItem[];
	count: number;
}

class WishlistService {
	async getWishlist(): Promise<WishlistData> {
		const response = await api.get("/wishlist");
		const data = response.data.data;
		return {
			items: data?.items ?? [],
			count: data?.count ?? data?.items?.length ?? 0,
		};
	}

	async addToWishlist(productId: string): Promise<WishlistItem> {
		const response = await api.post("/wishlist", { productId });
		return response.data.data;
	}

	async removeFromWishlist(productId: string): Promise<void> {
		await api.delete(`/wishlist/${productId}`);
	}
}

export const wishlistService = new WishlistService();
