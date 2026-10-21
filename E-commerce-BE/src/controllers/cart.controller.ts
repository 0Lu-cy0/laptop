import { Request, Response } from "express";
import { CartService } from "../services/cart.service";
import ApiResponse from "../dto/res/api.response";

const cartService = new CartService();

export const getCart = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const cart = await cartService.getOrCreateCart(userId);

	return res.json(ApiResponse.success(cart, "Cart retrieved successfully"));
};

export const addToCart = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id; // Try both properties
	const { productId, quantity = 1 } = req.body;

	console.log("🎯 Cart Controller - Full user token:", userToken);
	console.log("🎯 Cart Controller - userId extracted:", userId);

	if (!productId) {
		return res.status(400).json(ApiResponse.error("Product ID is required"));
	}

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	if (quantity <= 0) {
		return res.status(400).json(ApiResponse.error("Quantity must be greater than 0"));
	}

	const cart = await cartService.addToCart(userId, productId, parseInt(quantity));

	return res.json(ApiResponse.success(cart, "Product added to cart successfully"));
};

export const addMultipleToCart = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { items } = req.body;

	if (!userId) {
		return res.status(401).json(ApiResponse.error("User not authenticated"));
	}

	if (!items || !Array.isArray(items) || items.length === 0) {
		return res.status(400).json(ApiResponse.error("Items array is required and must not be empty"));
	}

	// Validate each item structure
	for (const item of items) {
		if (!item.productId) {
			return res.status(400).json(ApiResponse.error("Product ID is required for all items"));
		}
		if (!item.quantity || item.quantity <= 0) {
			return res.status(400).json(ApiResponse.error("Quantity must be greater than 0 for all items"));
		}
	}

	try {
		const cart = await cartService.addMultipleToCart(
			userId,
			items.map((item: any) => ({
				productId: item.productId,
				quantity: parseInt(item.quantity),
			})),
		);

		return res.json(ApiResponse.success(cart, "Products added to cart successfully"));
	} catch (error: any) {
		return res.status(error.status || 400).json(ApiResponse.error(error.message || "Failed to add products to cart"));
	}
};

export const updateCartItem = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { itemId } = req.params;
	const { quantity } = req.body;

	if (!quantity || quantity < 0) {
		return res.status(400).json(ApiResponse.error("Valid quantity is required"));
	}

	const cart = await cartService.updateCartItem(userId, itemId, parseInt(quantity));

	return res.json(ApiResponse.success(cart, "Cart item updated successfully"));
};

export const removeFromCart = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const { itemId } = req.params;

	const cart = await cartService.removeFromCart(userId, itemId);

	return res.json(ApiResponse.success(cart, "Product removed from cart successfully"));
};

export const clearCart = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const cart = await cartService.clearCart(userId);

	return res.json(ApiResponse.success(cart, "Cart cleared successfully"));
};

export const getCartSummary = async (req: Request, res: Response) => {
	const userToken = (req as any).user;
	const userId = userToken?.userId || userToken?.id;
	const summary = await cartService.getCartSummary(userId);

	return res.json(ApiResponse.success(summary, "Cart summary retrieved successfully"));
};
