import { useState, useEffect } from "react";
import { Product } from "../types";
import { laptopService } from "../services/laptopService";

interface UseLaptopsOptions {
	page?: number;
	limit?: number;
	categoryId?: string;
	brandId?: string;
	minPrice?: number;
	maxPrice?: number;
	search?: string;
	sortBy?: string;
	sortOrder?: string;
	status?: string;
	includeAllStatuses?: boolean;
}

export const useLaptops = (options: UseLaptopsOptions = {}) => {
	const [laptops, setLaptops] = useState<Product[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [totalPages, setTotalPages] = useState(0);
	const [total, setTotal] = useState(0);

	useEffect(() => {
		const fetchLaptops = async () => {
			try {
				setLoading(true);
				setError(null);
				const response = await laptopService.getAllLaptops(options);
				setLaptops(response.products);
				setTotalPages(response.pagination.totalPages);
				setTotal(response.pagination.total);
			} catch (error) {
				setError("Có lỗi xảy ra khi tải dữ liệu laptop");
				console.error("Error fetching laptops:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchLaptops();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [JSON.stringify(options)]);

	return { laptops, loading, error, totalPages, total };
};

export const useLaptop = (id: string | undefined) => {
	const [laptop, setLaptop] = useState<Product | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!id) {
			setLoading(false);
			return;
		}

		const fetchLaptop = async () => {
			try {
				setLoading(true);
				setError(null);
				const response = await laptopService.getLaptopById(id);
				setLaptop(response);
			} catch (error) {
				setError("Không tìm thấy laptop");
				console.error("Error fetching laptop:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchLaptop();
	}, [id]);

	return { laptop, loading, error };
};

export const useFeaturedLaptops = () => {
	const [laptops, setLaptops] = useState<Product[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const fetchFeaturedLaptops = async () => {
			try {
				setLoading(true);
				setError(null);
				const response = await laptopService.getFeaturedLaptops();
				setLaptops(response);
			} catch (error) {
				setError("Có lỗi xảy ra khi tải laptop nổi bật");
				console.error("Error fetching featured laptops:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchFeaturedLaptops();
	}, []);

	return { laptops, loading, error };
};
