import { useState, useEffect } from "react";
import { Order } from "../types";
import { orderService } from "../services/orderService";

export const useOrders = (isAdmin = false) => {
	const [orders, setOrders] = useState<Order[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [totalPages, setTotalPages] = useState(0);
	const [total, setTotal] = useState(0);

	const fetchOrders = async (params?: any) => {
		try {
			setLoading(true);
			setError(null);

			let response;
			if (isAdmin) {
				response = await orderService.getAllOrders(params);
				setOrders(response.orders);
				setTotalPages(response.pagination?.totalPages || 1);
				setTotal(response.pagination?.total || response.orders.length);
			} else {
				// For user orders, use getMyOrders which returns data.orders and data.pagination
				const myOrdersResponse = await orderService.getMyOrders(params);
				console.log("My orders response:", myOrdersResponse);

				if (myOrdersResponse.orders) {
					setOrders(myOrdersResponse.orders);
					setTotal(myOrdersResponse.pagination?.total || myOrdersResponse.orders.length);
					setTotalPages(myOrdersResponse.pagination?.totalPages || 1);
				} else if (Array.isArray(myOrdersResponse)) {
					// Fallback for direct array response
					setOrders(myOrdersResponse);
					setTotal(myOrdersResponse.length);
					setTotalPages(1);
				} else {
					setOrders([]);
					setTotal(0);
					setTotalPages(1);
				}
			}
		} catch (error) {
			setError("Có lỗi xảy ra khi tải đơn hàng");
			console.error("Error fetching orders:", error);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchOrders();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isAdmin]);

	return {
		orders,
		loading,
		error,
		totalPages,
		total,
		refetch: fetchOrders,
	};
};

export const useOrder = (id: string | undefined) => {
	const [order, setOrder] = useState<Order | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!id) {
			setLoading(false);
			return;
		}

		const fetchOrder = async () => {
			try {
				setLoading(true);
				setError(null);
				const response = await orderService.getOrderById(id);
				setOrder(response);
			} catch (error) {
				setError("Không tìm thấy đơn hàng");
				console.error("Error fetching order:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchOrder();
	}, [id]);

	return { order, loading, error };
};
