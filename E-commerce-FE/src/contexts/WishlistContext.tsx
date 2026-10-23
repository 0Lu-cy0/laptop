import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { wishlistService, WishlistItem } from "../services/wishlistService";
import { useAuth } from "./AuthContext";
import toast from "react-hot-toast";
import { getApiErrorMessage, logApiError } from "../utils/apiError";

interface WishlistContextType {
	items: WishlistItem[];
	ids: Set<string>;
	count: number;
	loading: boolean;
	toggle: (productId: string) => Promise<boolean>;
	isWished: (productId: string) => boolean;
	refresh: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export const useWishlist = () => {
	const context = useContext(WishlistContext);
	if (context === undefined) {
		throw new Error("useWishlist must be used within a WishlistProvider");
	}
	return context;
};

interface WishlistProviderProps {
	children: React.ReactNode;
}

export const WishlistProvider: React.FC<WishlistProviderProps> = ({ children }) => {
	const [items, setItems] = useState<WishlistItem[]>([]);
	const [loading, setLoading] = useState(false);
	const { user } = useAuth();

	const ids = useMemo(() => new Set(items.map((item) => item.productId)), [items]);
	const count = items.length;

	useEffect(() => {
		if (user) {
			loadWishlist();
		} else {
			setItems([]);
		}
	}, [user]);

	const loadWishlist = async () => {
		setLoading(true);
		try {
			const data = await wishlistService.getWishlist();
			setItems(data.items);
		} catch (error) {
			logApiError("WishlistContext.loadWishlist", error);
		} finally {
			setLoading(false);
		}
	};

	const toggle = async (productId: string): Promise<boolean> => {
		if (ids.has(productId)) {
			try {
				await wishlistService.removeFromWishlist(productId);
				setItems((prev) => prev.filter((item) => item.productId !== productId));
				return false;
			} catch (error) {
				logApiError("WishlistContext.toggle.remove", error);
				toast.error(getApiErrorMessage(error, "Không thể xoá khỏi danh sách yêu thích"));
				return true;
			}
		}

		try {
			const item = await wishlistService.addToWishlist(productId);
			if (item && item.product) {
				setItems((prev) => [
					item,
					...prev.filter((existing) => existing.productId !== productId),
				]);
			} else {
				await loadWishlist();
			}
			return true;
		} catch (error) {
			logApiError("WishlistContext.toggle.add", error);
			toast.error(getApiErrorMessage(error, "Không thể thêm vào danh sách yêu thích"));
			return false;
		}
	};

	const isWished = (productId: string): boolean => {
		return ids.has(productId);
	};

	const refresh = async () => {
		if (user) {
			await loadWishlist();
		}
	};

	const value = {
		items,
		ids,
		count,
		loading,
		toggle,
		isWished,
		refresh,
	};

	return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};
