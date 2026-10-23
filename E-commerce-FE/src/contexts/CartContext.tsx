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
	restoreSelectedItems: (itemIds: string[]) => void;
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

interface StoredCartSelection {
	selectedItemIds: string[];
	knownItemIds: string[];
	updatedAt: number;
}

// B19/E11: lựa chọn giỏ được lưu bền theo từng tài khoản. "knownItemIds"
// là danh sách món đã biết ở lần lưu gần nhất: món mới xuất hiện so với
// danh sách này sẽ tự được chọn (hành vi B19), còn món user đã bỏ chọn
// vẫn giữ nguyên trạng thái bỏ chọn sau F5/tải lại toàn trang. Không có
// bản lưu nào cho tài khoản = lần nạp đầu tiên = chọn tất cả.
const CART_SELECTION_STORAGE_PREFIX = "nckh_cart_selection:v1:";

const readStoredCartSelection = (identity: string): StoredCartSelection | null => {
	try {
		const raw = window.localStorage.getItem(CART_SELECTION_STORAGE_PREFIX + identity);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<StoredCartSelection>;
		if (!Array.isArray(parsed.selectedItemIds) || !Array.isArray(parsed.knownItemIds)) {
			return null;
		}
		return {
			selectedItemIds: parsed.selectedItemIds.filter((id): id is string => typeof id === "string"),
			knownItemIds: parsed.knownItemIds.filter((id): id is string => typeof id === "string"),
			updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
		};
	} catch {
		return null;
	}
};

const writeStoredCartSelection = (identity: string, selection: StoredCartSelection) => {
	try {
		window.localStorage.setItem(
			CART_SELECTION_STORAGE_PREFIX + identity,
			JSON.stringify(selection),
		);
	} catch {
		// localStorage không khả dụng — lựa chọn vẫn sống trong phiên trang.
	}
};

const removeStoredCartSelection = (identity: string) => {
	try {
		window.localStorage.removeItem(CART_SELECTION_STORAGE_PREFIX + identity);
	} catch {
		// Bỏ qua khi localStorage không khả dụng.
	}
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
	const storageIdentityRef = useRef<string | null>(null);
	const storedSelectionRef = useRef<StoredCartSelection | null>(null);
	const pendingRestoreSelectionRef = useRef<string[] | null>(null);

	const persistSelection = (nextSelected: Set<string>, cartForKnown: Cart | null = cartRef.current) => {
		const identity = storageIdentityRef.current;
		if (!identity || !cartForKnown) return;
		const record: StoredCartSelection = {
			selectedItemIds: Array.from(nextSelected),
			knownItemIds: cartForKnown.items.map((item) => item.id),
			updatedAt: Date.now(),
		};
		storedSelectionRef.current = record;
		writeStoredCartSelection(identity, record);
	};

	// Single entry point for applying a cart returned by the server: keeps
	// cartRef/selectedRef in sync with state and merges the selection via
	// reconcileSelection. Refs (not state closures) are read here so the
	// merge always uses the latest applied cart/selection, even after an
	// await. addToCartAndSelect still overrides the selection afterwards
	// (buy-now selects only the added item).
	const applyServerCart = (nextCart: Cart) => {
		const prevCartItemIds = new Set((cartRef.current?.items ?? []).map((item) => item.id));
		const nextItemIds = new Set(nextCart.items.map((item) => item.id));
		let nextSelected: Set<string>;

		if (pendingRestoreSelectionRef.current) {
			// Khôi phục lựa chọn từ nháp checkout (H1) thắng mọi cơ chế gộp khác.
			nextSelected = new Set(
				pendingRestoreSelectionRef.current.filter((id) => nextItemIds.has(id)),
			);
			pendingRestoreSelectionRef.current = null;
		} else if (storedSelectionRef.current) {
			const stored = storedSelectionRef.current;
			const knownItemIds = new Set(stored.knownItemIds);
			nextSelected = new Set(stored.selectedItemIds.filter((id) => nextItemIds.has(id)));
			nextItemIds.forEach((id) => {
				if (!knownItemIds.has(id)) {
					nextSelected.add(id);
				}
			});
		} else {
			nextSelected = reconcileSelection(selectedRef.current, prevCartItemIds, nextCart);
		}

		cartRef.current = nextCart;
		selectedRef.current = nextSelected;
		setCart(nextCart);
		setSelectedItems(nextSelected);
		persistSelection(nextSelected, nextCart);
	};

	useEffect(() => {
		const identity = user
			? String((user as any).id || user.email || user.userName || "").trim().toLowerCase()
			: "";
		storageIdentityRef.current = identity || null;
		storedSelectionRef.current = identity ? readStoredCartSelection(identity) : null;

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
				persistSelection(onlySelected, updatedCart);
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
			selectedRef.current = new Set<string>();
			setSelectedItems(new Set());
			storedSelectionRef.current = null;
			if (storageIdentityRef.current) {
				removeStoredCartSelection(storageIdentityRef.current);
			}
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
		persistSelection(newSet);
	};

	const restoreSelectedItems = (itemIds: string[]) => {
		const currentCart = cartRef.current;
		if (!currentCart) {
			pendingRestoreSelectionRef.current = itemIds;
			return;
		}
		const validIds = new Set(currentCart.items.map((item) => item.id));
		const restored = new Set(itemIds.filter((id) => validIds.has(id)));
		selectedRef.current = restored;
		setSelectedItems(restored);
		persistSelection(restored, currentCart);
	};

	const selectAllItems = () => {
		const currentCart = cartRef.current;
		if (!currentCart) return;
		const allSelected = new Set(currentCart.items.map((item) => item.id));
		selectedRef.current = allSelected;
		setSelectedItems(allSelected);
		persistSelection(allSelected, currentCart);
	};

	const unselectAllItems = () => {
		const emptySelection = new Set<string>();
		selectedRef.current = emptySelection;
		setSelectedItems(emptySelection);
		persistSelection(emptySelection);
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
		restoreSelectedItems,
		selectAllItems,
		unselectAllItems,
		refreshCart,
	};

	return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
