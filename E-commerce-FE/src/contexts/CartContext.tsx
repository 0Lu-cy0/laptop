import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { cartService, Cart } from "../services/cartService";
import toast from "react-hot-toast";
import { useAuth } from "./AuthContext";
import { getApiErrorMessage, logApiError } from "../utils/apiError";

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

// Merge the previous selection with a freshly loaded cart: keep the
// selection for items that are still in the cart, and auto-select items
// that newly appeared compared to the previous cart. Consequence: a first
// load (previous cart empty) selects everything, while an item the user
// manually unselected is never re-selected by later reloads.
const reconcileSelection = (
	prevSelected: Set<string>,
	prevCartItemIds: Set<string>,
	nextCart: Cart | null,
): Set<string> => {
	if (!nextCart) {
		return new Set<string>();
	}
	const nextItemIds = new Set(nextCart.items.map((item) => item.id));
	const merged = new Set<string>();
	prevSelected.forEach((id) => {
		if (nextItemIds.has(id)) {
			merged.add(id);
		}
	});
	nextItemIds.forEach((id) => {
		if (!prevCartItemIds.has(id)) {
			merged.add(id);
		}
	});
	return merged;
};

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

	const cartRef = useRef<Cart | null>(null);
	const selectedRef = useRef<Set<string>>(new Set<string>());

	// Single entry point for applying a cart returned by the server: keeps
	// cartRef/selectedRef in sync with state and merges the selection via
	// reconcileSelection. Refs (not state closures) are read here so the
	// merge always uses the latest applied cart/selection, even after an
	// await. addToCartAndSelect still overrides the selection afterwards
	// (buy-now selects only the added item).
	const applyServerCart = (nextCart: Cart) => {
		const prevCartItemIds = new Set((cartRef.current?.items ?? []).map((item) => item.id));
		const nextSelected = reconcileSelection(selectedRef.current, prevCartItemIds, nextCart);
		cartRef.current = nextCart;
		selectedRef.current = nextSelected;
		setCart(nextCart);
		setSelectedItems(nextSelected);
	};

	useEffect(() => {
		if (user) {
			
			loadCart();
		} else {
			
			cartRef.current = null;
			setCart(null);
			selectedRef.current = new Set<string>();
			setSelectedItems(new Set());
		}
	}, [user]);

	const loadCart = async () => {
		try {
			const cartData = await cartService.getCart();
			applyServerCart(cartData);
		} catch (error) {
			logApiError("Error loading cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể tải giỏ hàng"));
			cartRef.current = null;
			setCart(null);
		}
	};

	const addToCart = async (productId: string, quantity = 1) => {
		try {
			const updatedCart = await cartService.addToCart(productId, quantity);
			applyServerCart(updatedCart);
			toast.success("Đã thêm vào giỏ hàng");
		} catch (error) {
			logApiError("Error adding to cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể thêm vào giỏ hàng"));
		}
	};

	const addToCartAndSelect = async (productId: string, quantity = 1) => {
		try {
			const updatedCart = await cartService.addToCart(productId, quantity);
			applyServerCart(updatedCart);

			
			const addedItem = updatedCart.items.find((item) => item.product.id === productId);

			if (addedItem) {
				
				const onlySelected = new Set<string>([addedItem.id]);
				selectedRef.current = onlySelected;
				setSelectedItems(onlySelected);
			}

			toast.success("Đã thêm vào giỏ hàng và chọn sản phẩm");
		} catch (error) {
			logApiError("Error adding to cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể thêm vào giỏ hàng"));
			// Flag the error as already toasted so callers that catch the
			// rethrown error (e.g. ProductDetailPage buy-now) do not toast
			// the same message a second time.
			(error as any).__toastShown = true;
			throw error;
		}
	};

	const removeFromCart = async (itemId: string) => {
		try {
			const updatedCart = await cartService.removeFromCart(itemId);
			applyServerCart(updatedCart);
			toast.success("Đã xóa khỏi giỏ hàng");
		} catch (error) {
			logApiError("Error removing from cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể xóa sản phẩm khỏi giỏ hàng"));
		}
	};

	const updateQuantity = async (itemId: string, quantity: number) => {
		if (quantity <= 0) {
			removeFromCart(itemId);
			return;
		}

		try {
			const updatedCart = await cartService.updateCartItem(itemId, quantity);
			applyServerCart(updatedCart);
		} catch (error) {
			logApiError("Error updating cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể cập nhật số lượng trong giỏ hàng"));
		}
	};

	const clearCart = async () => {
		try {
			await cartService.clearCart();
			cartRef.current = null;
			setCart(null);
			toast.success("Đã xóa toàn bộ giỏ hàng");
		} catch (error) {
			logApiError("Error clearing cart:", error);
			toast.error(getApiErrorMessage(error, "Không thể xóa giỏ hàng"));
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
		const newSet = new Set(selectedRef.current);
		if (newSet.has(itemId)) {
			newSet.delete(itemId);
		} else {
			newSet.add(itemId);
		}
		selectedRef.current = newSet;
		setSelectedItems(newSet);
	};

	const selectAllItems = () => {
		const currentCart = cartRef.current;
		if (!currentCart) return;
		const allSelected = new Set(currentCart.items.map((item) => item.id));
		selectedRef.current = allSelected;
		setSelectedItems(allSelected);
	};

	const unselectAllItems = () => {
		const emptySelection = new Set<string>();
		selectedRef.current = emptySelection;
		setSelectedItems(emptySelection);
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
