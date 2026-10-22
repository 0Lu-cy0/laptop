import { Request, Response } from "express";
import { WishlistService } from "../services/wishlist.service";
import ApiResponse from "../dto/res/api.response";

const wishlistService = new WishlistService();

export const getMyWishlist = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const wishlist = await wishlistService.getWishlist(userId);

	return res.json(ApiResponse.success(wishlist, "Wishlist retrieved successfully"));
};

export const addToWishlist = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { productId } = req.body;

	if (!productId) {
		return res.status(400).json(ApiResponse.error("Product ID is required"));
	}

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	const item = await wishlistService.addItem(userId, productId);

	return res.json(ApiResponse.success(item, "Product added to wishlist successfully"));
};

export const removeFromWishlist = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { productId } = req.params;

	const wishlist = await wishlistService.removeItem(userId, productId);

	return res.json(ApiResponse.success(wishlist, "Product removed from wishlist successfully"));
};
