import React, { createContext, useContext, useState, useEffect } from "react";
import { cartService, Cart } from "../services/cartService";
import toast from "react-hot-toast";
import { useAuth } from "./AuthContext";

interface CartContextType {
	cart: Cart | null;
	selectedItems: Set<string>;
	addToCart: (productId: string, quantity?: number) => Promise<void>;
	addToCartAndSelect: (productId: string, quantity?: number) => Promise<void>;
	removeFromCart: (itemId: string) => Promise<void>;
	updateQuantity: (itemId: string, quantity: number) => Promise<void>;
	clearCart: () => Promise<void>;
	getTotalPrice: () => number;
	getTotalItems: () => number;
	getSelectedTotalPrice: () => number;
	getSelectedTotalItems: () => number;
	toggleSelectItem: (itemId: string) => void;
	selectAllItems: () => void;
	unselectAllItems: () => void;
	refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const useCart = () => {
	const context = useContext(CartContext);
	if (context === undefined) {
		throw new Error("useCart must be used within a CartProvider");
	}
	return context;
};

interface CartProviderProps {
	children: React.ReactNode;
}

export const CartProvider: React.FC<CartProviderProps> = ({ children }) => {
	const [cart, setCart] = useState<Cart | null>(null);
	const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
	const { user } = useAuth();

	useEffect(() => {
		if (user) {
			// Chỉ load cart khi đã đăng nhập
			loadCart();
		} else {
			// Clear cart khi chưa đăng nhập hoặc đã logout
			setCart(null);
			setSelectedItems(new Set());
		}
	}, [user]);

	const loadCart = async () => {
		try {
			const cartData = await cartService.getCart();
			setCart(cartData);
		} catch (error) {
			console.error("Error loading cart:", error);
			// If error (user not authenticated), set empty cart
			setCart(null);
		}
	};

	const addToCart = async (productId: string, quantity = 1) => {
		try {
			const updatedCart = await cartService.addToCart(productId, quantity);
			setCart(updatedCart);
			toast.success("Đã thêm vào giỏ hàng");
		} catch (error) {
			toast.error("Có lỗi xảy ra khi thêm vào giỏ hàng");
			console.error("Error adding to cart:", error);
		}
	};

	const addToCartAndSelect = async (productId: string, quantity = 1) => {
		try {
			const updatedCart = await cartService.addToCart(productId, quantity);
			setCart(updatedCart);

			// Tìm item vừa thêm vào (item có productId trùng)
			const addedItem = updatedCart.items.find((item) => item.product.id === productId);

			if (addedItem) {
				// Clear selection cũ và chỉ select item mới
				setSelectedItems(new Set([addedItem.id]));
			}

			toast.success("Đã thêm vào giỏ hàng và chọn sản phẩm");
		} catch (error) {
			toast.error("Có lỗi xảy ra khi thêm vào giỏ hàng");
			console.error("Error adding to cart:", error);
			throw error;
		}
	};

	const removeFromCart = async (itemId: string) => {
		try {
			const updatedCart = await cartService.removeFromCart(itemId);
			setCart(updatedCart);
			toast.success("Đã xóa khỏi giỏ hàng");
		} catch (error) {
			toast.error("Có lỗi xảy ra khi xóa khỏi giỏ hàng");
			console.error("Error removing from cart:", error);
		}
	};

	const updateQuantity = async (itemId: string, quantity: number) => {
		if (quantity <= 0) {
			removeFromCart(itemId);
			return;
		}

		try {
			const updatedCart = await cartService.updateCartItem(itemId, quantity);
			setCart(updatedCart);
		} catch (error) {
			toast.error("Có lỗi xảy ra khi cập nhật giỏ hàng");
			console.error("Error updating cart:", error);
		}
	};

	const clearCart = async () => {
		try {
			await cartService.clearCart();
			setCart(null);
			toast.success("Đã xóa toàn bộ giỏ hàng");
		} catch (error) {
			toast.error("Có lỗi xảy ra khi xóa giỏ hàng");
			console.error("Error clearing cart:", error);
		}
	};

	const getTotalPrice = () => {
		return cart?.totalAmount ? parseFloat(cart.totalAmount) : 0;
	};

	const getTotalItems = () => {
		return cart?.totalItems || 0;
	};

	const getSelectedTotalPrice = () => {
		if (!cart) return 0;
		return cart.items
			.filter((item) => selectedItems.has(item.id))
			.reduce((total, item) => total + parseFloat(item.totalPrice), 0);
	};

	const getSelectedTotalItems = () => {
		if (!cart) return 0;
		return cart.items
			.filter((item) => selectedItems.has(item.id))
			.reduce((total, item) => total + item.quantity, 0);
	};

	const toggleSelectItem = (itemId: string) => {
		setSelectedItems((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(itemId)) {
				newSet.delete(itemId);
			} else {
				newSet.add(itemId);
			}
			return newSet;
		});
	};

	const selectAllItems = () => {
		if (!cart) return;
		setSelectedItems(new Set(cart.items.map((item) => item.id)));
	};

	const unselectAllItems = () => {
		setSelectedItems(new Set());
	};

	const refreshCart = async () => {
		await loadCart();
	};

	const value = {
		cart,
		selectedItems,
		addToCart,
		addToCartAndSelect,
		removeFromCart,
		updateQuantity,
		clearCart,
		getTotalPrice,
		getTotalItems,
		getSelectedTotalPrice,
		getSelectedTotalItems,
		toggleSelectItem,
		selectAllItems,
		unselectAllItems,
		refreshCart,
	};

	return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
