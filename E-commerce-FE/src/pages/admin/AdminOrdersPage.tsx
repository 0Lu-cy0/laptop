import React, { useState, useEffect, useCallback } from "react";
import {
	Box,
	Typography,
	Card,
	CardContent,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	IconButton,
	Chip,
	CircularProgress,
	Alert,
	TextField,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	Button,
	Grid,
	Pagination,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Tooltip,
} from "@mui/material";
import {
	Visibility as VisibilityIcon,
	Edit as EditIcon,
	Refresh as RefreshIcon,
	ShoppingCart as ShoppingCartIcon,
	FilterList as FilterListIcon,
	Cancel as CancelIcon,
	Schedule as ScheduleIcon,
	CheckCircleOutline as CheckCircleOutlineIcon,
	Loop as LoopIcon,
	LocalShipping as LocalShippingIcon,
	CheckCircle as CheckCircleIcon,
	ErrorOutline as ErrorOutlineIcon,
	Replay as ReplayIcon,
	Block as BlockIcon,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { orderService } from "../../services/orderService";
import { Order } from "../../types";
import toast from "react-hot-toast";

const AdminOrdersPage: React.FC = () => {
	const [orders, setOrders] = useState<Order[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);
	const [pagination, setPagination] = useState({
		page: 1,
		limit: 10,
		total: 0,
		pages: 0,
	});
	const [filters, setFilters] = useState({
		status: "",
		search: "",
	});
	const [statusDialogOpen, setStatusDialogOpen] = useState(false);
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
	const [newStatus, setNewStatus] = useState("");
	const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
	const [cancelReason, setCancelReason] = useState("");
	const [cancelling, setCancelling] = useState(false);
	const [paymentStatusDialogOpen, setPaymentStatusDialogOpen] = useState(false);
	const [newPaymentStatus, setNewPaymentStatus] = useState("");
	// E6: dialog chi tiết đơn (nút "Xem chi tiết" trước đây không gắn onClick).
	const [detailOrder, setDetailOrder] = useState<Order | null>(null);

	const fetchOrders = useCallback(async () => {
		try {
			setLoading(true);
			setError(null);

			const params: any = {
				page: pagination.page,
				limit: pagination.limit,
			};

			if (filters.status) {
				params.status = filters.status;
			}

			const response = await orderService.getAllOrders(params);

			setOrders(response.orders || []);
			setPagination((prev) => ({
				...prev,
				total: response.pagination?.total || 0,
				pages: response.pagination?.totalPages || 0,
			}));
		} catch (error: any) {
			console.error("Error fetching orders:", error);
			const errorMessage = error.response?.data?.message || "Không thể tải danh sách đơn hàng";
			setError(errorMessage);
			setOrders([]);
		} finally {
			setLoading(false);
		}
	}, [pagination.page, pagination.limit, filters]);

	useEffect(() => {
		fetchOrders();
	}, [fetchOrders]);

	const handlePageChange = (_event: React.ChangeEvent<unknown>, newPage: number) => {
		setPagination((prev) => ({ ...prev, page: newPage }));
	};

	const handleStatusFilter = (status: string) => {
		setFilters((prev) => ({ ...prev, status }));
		setPagination((prev) => ({ ...prev, page: 1 }));
	};

	const handleUpdateStatus = async () => {
		if (!selectedOrder || !newStatus) return;

		try {
			setLoading(true);
			await orderService.updateOrderStatus(selectedOrder.id, newStatus);
			setSuccess("Cập nhật trạng thái đơn hàng thành công");
			setStatusDialogOpen(false);
			setSelectedOrder(null);
			setNewStatus("");
			await fetchOrders();
		} catch (error: any) {
			console.error("Error updating order status:", error);
			setError(error.response?.data?.message || "Không thể cập nhật trạng thái đơn hàng");
		} finally {
			setLoading(false);
		}
	};

	const openStatusDialog = (order: Order) => {
		setSelectedOrder(order);
		setNewStatus(order.status);
		setStatusDialogOpen(true);
	};

	const handleUpdatePaymentStatus = async () => {
		if (!selectedOrder || !newPaymentStatus) return;

		try {
			setLoading(true);
			await orderService.updatePaymentStatus(selectedOrder.id, newPaymentStatus);
			toast.success("Cập nhật trạng thái thanh toán thành công");
			setPaymentStatusDialogOpen(false);
			setSelectedOrder(null);
			setNewPaymentStatus("");
			await fetchOrders();
		} catch (error: any) {
			console.error("Error updating payment status:", error);
			toast.error(error.response?.data?.message || "Không thể cập nhật trạng thái thanh toán");
		} finally {
			setLoading(false);
		}
	};

	const openPaymentStatusDialog = (order: Order) => {
		setSelectedOrder(order);
		setNewPaymentStatus(order.paymentStatus);
		setPaymentStatusDialogOpen(true);
	};

	const canCancelOrder = (status: string) => {
		return status !== "DELIVERED" && status !== "CANCELLED";
	};

	const handleOpenCancelDialog = (order: Order) => {
		setSelectedOrder(order);
		setCancelDialogOpen(true);
		setCancelReason("");
	};

	const handleCloseCancelDialog = () => {
		setCancelDialogOpen(false);
		setSelectedOrder(null);
		setCancelReason("");
	};

	const handleCancelOrder = async () => {
		if (!selectedOrder || !cancelReason.trim()) {
			toast.error("Vui lòng nhập lý do hủy đơn");
			return;
		}

		try {
			setCancelling(true);
			await orderService.adminCancelOrder(selectedOrder.id, cancelReason);
			toast.success("Hủy đơn hàng thành công!");
			handleCloseCancelDialog();
			await fetchOrders();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Không thể hủy đơn hàng");
		} finally {
			setCancelling(false);
		}
	};

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(price);
	};

	const formatDate = (dateString: string) => {
		return new Date(dateString).toLocaleDateString("vi-VN");
	};

	const getStatusColor = (status: string) => {
		const normalizedStatus = status.toLowerCase();
		const statusColors: {
			[key: string]: "default" | "primary" | "secondary" | "error" | "info" | "success" | "warning";
		} = {
			pending: "warning",
			confirmed: "info",
			processing: "info",
			shipped: "info",
			delivered: "success",
			cancelled: "error",
		};
		return statusColors[normalizedStatus] || "default";
	};

	const getStatusLabel = (status: string) => {
		const normalizedStatus = status.toLowerCase();
		const statusLabels: { [key: string]: string } = {
			pending: "Chờ xác nhận",
			confirmed: "Đã xác nhận",
			processing: "Đang xử lý",
			shipped: "Đã gửi hàng",
			delivered: "Đã giao hàng",
			cancelled: "Đã hủy",
		};
		return statusLabels[normalizedStatus] || status;
	};

	
	
	
	const getStatusIcon = (status: string) => {
		const normalizedStatus = status.toLowerCase();
		switch (normalizedStatus) {
			case "pending":
				return <ScheduleIcon fontSize="small" />;
			case "confirmed":
				return <CheckCircleOutlineIcon fontSize="small" />;
			case "processing":
				return <LoopIcon fontSize="small" />;
			case "shipped":
				return <LocalShippingIcon fontSize="small" />;
			case "delivered":
				return <CheckCircleIcon fontSize="small" />;
			case "cancelled":
				return <CancelIcon fontSize="small" />;
			default:
				return <ScheduleIcon fontSize="small" />;
		}
	};

	const getPaymentStatusLabel = (paymentStatus: string) => {
		switch (paymentStatus) {
			case "completed":
				return "Đã thanh toán";
			case "pending":
				return "Chờ thanh toán";
			case "failed":
				return "Thất bại";
			case "refunded":
				return "Đã hoàn tiền";
			case "cancelled":
				return "Đã hủy";
			default:
				return paymentStatus;
		}
	};

	const getPaymentStatusColor = (
		paymentStatus: string,
	): "default" | "success" | "error" | "info" | "warning" => {
		switch (paymentStatus) {
			case "completed":
				return "success";
			case "failed":
				return "error";
			case "refunded":
				return "info";
			case "cancelled":
				return "default";
			default:
				return "warning";
		}
	};

	const getPaymentStatusIcon = (paymentStatus: string) => {
		switch (paymentStatus) {
			case "completed":
				return <CheckCircleIcon fontSize="small" />;
			case "failed":
				return <ErrorOutlineIcon fontSize="small" />;
			case "refunded":
				return <ReplayIcon fontSize="small" />;
			case "cancelled":
				return <BlockIcon fontSize="small" />;
			default:
				return <ScheduleIcon fontSize="small" />;
		}
	};

	if (loading && orders.length === 0) {
		return (
			<AdminLayout>
				<Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
					<CircularProgress size={60} />
				</Box>
			</AdminLayout>
		);
	}

	return (
		<AdminLayout>
			<Box sx={{ p: 3 }}>
				<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
					<Typography
						variant="h4"
						component="h1"
						sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 1 }}
					>
						<ShoppingCartIcon sx={{ color: "primary.main" }} />
						Quản lý Đơn hàng
					</Typography>
					<Button
						variant="outlined"
						onClick={fetchOrders}
						startIcon={<RefreshIcon />}
						disabled={loading}
					>
						Làm mới
					</Button>
				</Box>

				{success && (
					<Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
						{success}
					</Alert>
				)}
				{error && (
					<Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
						{error}
					</Alert>
				)}

				<Card elevation={1} sx={{ mb: 3 }}>
					<CardContent>
						<Grid container spacing={2} alignItems="center">
							<Grid item>
								<FilterListIcon color="action" />
							</Grid>
							<Grid item xs={12} sm={6} md={3}>
								<FormControl fullWidth size="small">
									<InputLabel>Trạng thái</InputLabel>
									<Select
										value={filters.status}
										label="Trạng thái"
										onChange={(e) => handleStatusFilter(e.target.value)}
									>
										<MenuItem value="">Tất cả</MenuItem>
										<MenuItem value="PENDING">Chờ xác nhận</MenuItem>
										<MenuItem value="CONFIRMED">Đã xác nhận</MenuItem>
										<MenuItem value="PROCESSING">Đang xử lý</MenuItem>
										<MenuItem value="SHIPPED">Đã gửi hàng</MenuItem>
										<MenuItem value="DELIVERED">Đã giao hàng</MenuItem>
										<MenuItem value="CANCELLED">Đã hủy</MenuItem>
									</Select>
								</FormControl>
							</Grid>
							<Grid item xs={12} sm={6} md={4}>
								<TextField
									fullWidth
									size="small"
									label="Tìm kiếm theo mã đơn hàng"
									value={filters.search}
									onChange={(e) =>
										setFilters((prev) => ({ ...prev, search: e.target.value }))
									}
									placeholder="Nhập mã đơn hàng..."
								/>
							</Grid>
						</Grid>
					</CardContent>
				</Card>

				<Card elevation={3}>
					<CardContent sx={{ p: 0 }}>
						<TableContainer component={Paper}>
							<Table>
								<TableHead>
									<TableRow>
										<TableCell>Mã đơn hàng</TableCell>
										<TableCell>Khách hàng</TableCell>
										<TableCell>Sản phẩm</TableCell>
										<TableCell>Số lượng</TableCell>
										<TableCell>Tổng tiền</TableCell>
										<TableCell>Trạng thái thanh toán</TableCell>
										<TableCell>Trạng thái đơn hàng</TableCell>
										<TableCell>Phương thức</TableCell>
										<TableCell>Ngày tạo</TableCell>
										<TableCell>Hành động</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{orders.map((order) => (
										<TableRow key={order.id} hover>
											<TableCell>
												<Box>
													<Typography
														variant="subtitle2"
														sx={{ fontWeight: 600 }}
													>
														#{order.orderNumber || order.id}
													</Typography>
													<Typography variant="caption" color="text.secondary">
														{new Date(order.createdAt).toLocaleString(
															"vi-VN",
														)}
													</Typography>
												</Box>
											</TableCell>
											<TableCell>
												<Box>
													<Typography variant="body2" sx={{ fontWeight: 500 }}>
														{order.customerName || "N/A"}
													</Typography>
													<Typography variant="caption" color="text.secondary">
														{order.shippingPhone || "N/A"}
													</Typography>
													{order.customerEmail && (
														<Typography
															variant="caption"
															color="text.secondary"
															display="block"
														>
															{order.customerEmail}
														</Typography>
													)}
												</Box>
											</TableCell>
											<TableCell>
												<Box sx={{ maxWidth: 200 }}>
													{order.items && order.items.length > 0 ? (
														<>
															{order.items.map((item, index) => (
																<Box
																	key={item.id}
																	sx={{
																		mb:
																			index <
																			order.items!.length - 1
																				? 1
																				: 0,
																	}}
																>
																	<Box
																		sx={{
																			display: "flex",
																			alignItems: "center",
																			gap: 1,
																		}}
																	>
																		{item.productImage && (
																			<Box
																				component="img"
																				src={
																					item.productImage
																				}
																				alt={
																					item.productName
																				}
																				sx={{
																					width: 40,
																					height: 40,
																					borderRadius: 1,
																					objectFit:
																						"cover",
																				}}
																			/>
																		)}
																		<Box>
																			<Typography
																				variant="body2"
																				sx={{
																					fontWeight: 500,
																				}}
																			>
																				{item.productName}
																			</Typography>
																			<Typography
																				variant="caption"
																				color="text.secondary"
																			>
																				SKU:{" "}
																				{item.productSku}
																			</Typography>
																		</Box>
																	</Box>
																</Box>
															))}
														</>
													) : (
														<Typography
															variant="body2"
															color="text.secondary"
														>
															Không có sản phẩm
														</Typography>
													)}
												</Box>
											</TableCell>
											<TableCell>
												<Typography variant="body2" sx={{ fontWeight: 500 }}>
													{order.totalItems || 0} sản phẩm
												</Typography>
											</TableCell>
											<TableCell>
												<Box>
													<Typography
														variant="body2"
														sx={{ fontWeight: 600, color: "success.main" }}
													>
														{formatPrice(order.totalAmount || 0)}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
														display="block"
													>
														Phí ship: {formatPrice(order.shippingFee || 0)}
													</Typography>
													<Typography
														variant="caption"
														color="text.secondary"
														display="block"
													>
														Thuế: {formatPrice(order.taxAmount || 0)}
													</Typography>
												</Box>
											</TableCell>
											<TableCell>
												<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
													<Chip
														label={getPaymentStatusLabel(order.paymentStatus)}
														color={getPaymentStatusColor(order.paymentStatus)}
														icon={getPaymentStatusIcon(order.paymentStatus)}
														size="small"
													/>
													<Tooltip title="Cập nhật trạng thái thanh toán">
														<IconButton
															size="small"
															color="primary"
															onClick={() =>
																openPaymentStatusDialog(order)
															}
															disabled={loading}
														>
															<EditIcon fontSize="small" />
														</IconButton>
													</Tooltip>
												</Box>
												{order.paymentTransactionId && (
													<Typography
														variant="caption"
														color="text.secondary"
														display="block"
													>
														ID: {order.paymentTransactionId}
													</Typography>
												)}
											</TableCell>
											<TableCell>
												<Chip
													label={getStatusLabel(order.status)}
													color={getStatusColor(order.status)}
													icon={getStatusIcon(order.status)}
													size="small"
												/>
												{order.confirmedAt && (
													<Typography
														variant="caption"
														color="text.secondary"
														display="block"
													>
														Xác nhận:{" "}
														{new Date(order.confirmedAt).toLocaleDateString(
															"vi-VN",
														)}
													</Typography>
												)}
											</TableCell>
											<TableCell>
												<Chip
													label={
														order.paymentMethod === "COD"
															? "Thu hộ"
															: order.paymentMethod === "MOMO"
															? "MoMo"
															: order.paymentMethod
													}
													variant="outlined"
													size="small"
												/>
											</TableCell>
											<TableCell>
												<Typography variant="body2" color="text.secondary">
													{formatDate(order.createdAt)}
												</Typography>
											</TableCell>
											<TableCell>
												<Box sx={{ display: "flex", gap: 1 }}>
													<Tooltip title="Xem chi tiết">
														<IconButton
															size="small"
															color="primary"
															aria-label={`Xem chi tiết đơn ${order.orderNumber || order.id}`}
															onClick={() => setDetailOrder(order)}
														>
															<VisibilityIcon />
														</IconButton>
													</Tooltip>
													<Tooltip title="Cập nhật trạng thái">
														<IconButton
															size="small"
															color="success"
															onClick={() => openStatusDialog(order)}
															disabled={loading}
														>
															<EditIcon />
														</IconButton>
													</Tooltip>
													{canCancelOrder(order.status) && (
														<Tooltip title="Hủy đơn hàng">
															<IconButton
																size="small"
																color="error"
																onClick={() =>
																	handleOpenCancelDialog(order)
																}
																disabled={loading}
															>
																<CancelIcon />
															</IconButton>
														</Tooltip>
													)}
												</Box>
											</TableCell>
										</TableRow>
									))}
									{orders.length === 0 && (
										<TableRow>
											<TableCell colSpan={10} align="center" sx={{ py: 4 }}>
												<Typography variant="body1" color="text.secondary">
													{loading ? "Đang tải..." : "Chưa có đơn hàng nào"}
												</Typography>
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
						</TableContainer>

						{pagination.pages > 1 && (
							<Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
								<Pagination
									count={pagination.pages}
									page={pagination.page}
									onChange={handlePageChange}
									color="primary"
									size="large"
								/>
							</Box>
						)}
					</CardContent>
				</Card>

				<Dialog open={statusDialogOpen} onClose={() => setStatusDialogOpen(false)} maxWidth="sm" fullWidth>
					<DialogTitle>
						Cập nhật trạng thái đơn hàng #{selectedOrder?.orderNumber || selectedOrder?.id}
					</DialogTitle>
					<DialogContent>
						<Box sx={{ mt: 2 }}>
							<FormControl fullWidth>
								<InputLabel>Trạng thái mới</InputLabel>
								<Select
									value={newStatus}
									label="Trạng thái mới"
									onChange={(e) => setNewStatus(e.target.value)}
								>
									<MenuItem value="PENDING">Chờ xác nhận</MenuItem>
									<MenuItem value="CONFIRMED">Đã xác nhận</MenuItem>
									<MenuItem value="PROCESSING">Đang xử lý</MenuItem>
									<MenuItem value="SHIPPED">Đã gửi hàng</MenuItem>
									<MenuItem value="DELIVERED">Đã giao hàng</MenuItem>
									<MenuItem value="CANCELLED">Đã hủy</MenuItem>
								</Select>
							</FormControl>
						</Box>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2 }}>
						<Button onClick={() => setStatusDialogOpen(false)}>Hủy</Button>
						<Button
							onClick={handleUpdateStatus}
							variant="contained"
							disabled={!newStatus || newStatus === selectedOrder?.status || loading}
						>
							{loading ? <CircularProgress size={20} /> : "Cập nhật"}
						</Button>
					</DialogActions>
				</Dialog>

				<Dialog
					open={paymentStatusDialogOpen}
					onClose={() => setPaymentStatusDialogOpen(false)}
					maxWidth="sm"
					fullWidth
				>
					<DialogTitle>
						Cập nhật trạng thái thanh toán #{selectedOrder?.orderNumber || selectedOrder?.id}
					</DialogTitle>
					<DialogContent>
						<Box sx={{ mt: 2 }}>
							<FormControl fullWidth>
								<InputLabel>Trạng thái thanh toán mới</InputLabel>
								<Select
									value={newPaymentStatus}
									label="Trạng thái thanh toán mới"
									onChange={(e) => setNewPaymentStatus(e.target.value)}
								>
									<MenuItem value="pending">Chờ thanh toán</MenuItem>
									<MenuItem value="completed">Đã thanh toán</MenuItem>
									<MenuItem value="failed">Thanh toán thất bại</MenuItem>
									<MenuItem value="refunded">Đã hoàn tiền</MenuItem>
									<MenuItem value="cancelled">Đã hủy</MenuItem>
								</Select>
							</FormControl>
						</Box>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2 }}>
						<Button onClick={() => setPaymentStatusDialogOpen(false)}>Hủy</Button>
						<Button
							onClick={handleUpdatePaymentStatus}
							variant="contained"
							disabled={
								!newPaymentStatus ||
								newPaymentStatus === selectedOrder?.paymentStatus ||
								loading
							}
						>
							{loading ? <CircularProgress size={20} /> : "Cập nhật"}
						</Button>
					</DialogActions>
				</Dialog>

				<Dialog open={cancelDialogOpen} onClose={handleCloseCancelDialog} maxWidth="sm" fullWidth>
					<DialogTitle>Hủy đơn hàng #{selectedOrder?.orderNumber || selectedOrder?.id}</DialogTitle>
					<DialogContent>
						<Box sx={{ mt: 2 }}>
							<Alert severity="warning" sx={{ mb: 2 }}>
								Hành động này sẽ hủy đơn hàng và hoàn trả kho hàng. Không thể hoàn tác!
							</Alert>
							<TextField
								fullWidth
								required
								multiline
								rows={4}
								label="Lý do hủy đơn"
								value={cancelReason}
								onChange={(e) => setCancelReason(e.target.value)}
								placeholder="VD: Hết hàng trong kho, Khách hàng yêu cầu hủy, Địa chỉ không hợp lệ..."
								helperText="Lý do này sẽ được gửi cho khách hàng"
							/>
						</Box>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2 }}>
						<Button onClick={handleCloseCancelDialog} disabled={cancelling}>
							Đóng
						</Button>
						<Button
							onClick={handleCancelOrder}
							variant="contained"
							color="error"
							disabled={cancelling || !cancelReason.trim()}
							startIcon={cancelling ? <CircularProgress size={20} /> : <CancelIcon />}
						>
							{cancelling ? "Đang hủy..." : "Xác nhận hủy"}
						</Button>
					</DialogActions>
				</Dialog>
				<Dialog open={!!detailOrder} onClose={() => setDetailOrder(null)} maxWidth="md" fullWidth>
					<DialogTitle>
						Chi tiết đơn hàng #{detailOrder?.orderNumber || detailOrder?.id}
					</DialogTitle>
					<DialogContent dividers>
						{detailOrder && (
							<Box>
								<Grid container spacing={2} sx={{ mb: 2 }}>
									<Grid item xs={12} sm={6}>
										<Typography variant="subtitle2" color="text.secondary">
											Khách hàng
										</Typography>
										<Typography variant="body1" sx={{ fontWeight: 600 }}>
											{detailOrder.customerName || "N/A"}
										</Typography>
										<Typography variant="body2" color="text.secondary">
											{detailOrder.customerEmail || ""}
										</Typography>
										<Typography variant="body2" color="text.secondary">
											{detailOrder.shippingPhone || ""}
										</Typography>
									</Grid>
									<Grid item xs={12} sm={6}>
										<Typography variant="subtitle2" color="text.secondary">
											Địa chỉ giao hàng
										</Typography>
										<Typography variant="body2">
											{[detailOrder.shippingAddress, detailOrder.shippingWard, detailOrder.shippingDistrict, detailOrder.shippingCity]
												.filter(Boolean)
												.join(", ") || "N/A"}
										</Typography>
									</Grid>
									<Grid item xs={6} sm={3}>
										<Typography variant="subtitle2" color="text.secondary">
											Trạng thái đơn
										</Typography>
										<Chip
											label={getStatusLabel(detailOrder.status)}
											color={getStatusColor(detailOrder.status)}
											size="small"
										/>
									</Grid>
									<Grid item xs={6} sm={3}>
										<Typography variant="subtitle2" color="text.secondary">
											Thanh toán
										</Typography>
										<Chip
											label={getPaymentStatusLabel(detailOrder.paymentStatus)}
											color={getPaymentStatusColor(detailOrder.paymentStatus)}
											size="small"
										/>
									</Grid>
									<Grid item xs={6} sm={3}>
										<Typography variant="subtitle2" color="text.secondary">
											Phương thức
										</Typography>
										<Typography variant="body2">
											{detailOrder.paymentMethod === "COD"
												? "Thu hộ (COD)"
												: detailOrder.paymentMethod === "MOMO"
													? "MoMo"
													: detailOrder.paymentMethod}
										</Typography>
									</Grid>
									<Grid item xs={6} sm={3}>
										<Typography variant="subtitle2" color="text.secondary">
											Ngày tạo
										</Typography>
										<Typography variant="body2">
											{new Date(detailOrder.createdAt).toLocaleString("vi-VN")}
										</Typography>
									</Grid>
								</Grid>

								<Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
									Sản phẩm trong đơn
								</Typography>
								<TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
									<Table size="small">
										<TableHead>
											<TableRow>
												<TableCell>Sản phẩm</TableCell>
												<TableCell align="right">Đơn giá</TableCell>
												<TableCell align="center">Số lượng</TableCell>
												<TableCell align="right">Thành tiền</TableCell>
											</TableRow>
										</TableHead>
										<TableBody>
											{(detailOrder.items || []).map((item) => (
												<TableRow key={item.id}>
													<TableCell>
														<Typography variant="body2" sx={{ fontWeight: 500 }}>
															{item.productName}
														</Typography>
														<Typography variant="caption" color="text.secondary">
															SKU: {item.productSku}
														</Typography>
													</TableCell>
													<TableCell align="right">{formatPrice(item.price || 0)}</TableCell>
													<TableCell align="center">{item.quantity}</TableCell>
													<TableCell align="right">
														{formatPrice(item.totalPrice || (item.price || 0) * item.quantity)}
													</TableCell>
												</TableRow>
											))}
											{(detailOrder.items || []).length === 0 && (
												<TableRow>
													<TableCell colSpan={4} align="center">
														Không có sản phẩm
													</TableCell>
												</TableRow>
											)}
										</TableBody>
									</Table>
								</TableContainer>

								<Box sx={{ maxWidth: 360, ml: "auto" }}>
									<Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
										<Typography variant="body2" color="text.secondary">
											Tạm tính
										</Typography>
										<Typography variant="body2">{formatPrice(detailOrder.subtotalAmount || 0)}</Typography>
									</Box>
									<Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
										<Typography variant="body2" color="text.secondary">
											Phí vận chuyển
										</Typography>
										<Typography variant="body2">{formatPrice(detailOrder.shippingFee || 0)}</Typography>
									</Box>
									{(detailOrder.discountAmount || 0) > 0 && (
										<Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
											<Typography variant="body2" color="text.secondary">
												Giảm giá
											</Typography>
											<Typography variant="body2" color="success.main">
												-{formatPrice(detailOrder.discountAmount || 0)}
											</Typography>
										</Box>
									)}
									<Box
										sx={{
											display: "flex",
											justifyContent: "space-between",
											py: 1,
											borderTop: "1px solid",
											borderColor: "divider",
											mt: 1,
										}}
									>
										<Typography variant="body1" sx={{ fontWeight: 700 }}>
											Tổng cộng
										</Typography>
										<Typography variant="body1" sx={{ fontWeight: 700, color: "success.main" }}>
											{formatPrice(detailOrder.totalAmount || 0)}
										</Typography>
									</Box>
								</Box>

								{detailOrder.notes && (
									<Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
										Ghi chú của khách: {detailOrder.notes}
									</Typography>
								)}
							</Box>
						)}
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2 }}>
						<Button onClick={() => setDetailOrder(null)}>Đóng</Button>
					</DialogActions>
				</Dialog>
			</Box>
		</AdminLayout>
	);
};

export default AdminOrdersPage;
