import { useState, useEffect } from "react";
import { Banner } from "../types";
import { bannerService } from "../services/bannerService";

export const useBanners = () => {
	const [banners, setBanners] = useState<Banner[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const fetchBanners = async () => {
		try {
			setLoading(true);
			setError(null);
			const response = await bannerService.getAllBanners();
			setBanners(response.data.items);
		} catch (err) {
			setError("Không thể tải danh sách banner");
			console.error("Error fetching banners:", err);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchBanners();
	}, []);

	return {
		banners,
		loading,
		error,
		refetch: fetchBanners,
	};
};

export const useActiveBanners = () => {
	const [banners, setBanners] = useState<Banner[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const fetchActiveBanners = async () => {
		try {
			setLoading(true);
			setError(null);
			const response = await bannerService.getActiveBanners();
			setBanners(response.data.items);
		} catch (err) {
			setError("Không thể tải banner");
			console.error("Error fetching active banners:", err);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchActiveBanners();
	}, []);

	return {
		banners,
		loading,
		error,
		refetch: fetchActiveBanners,
	};
};
