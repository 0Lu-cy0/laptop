import React, { useState } from "react";
import {
	Container,
	Typography,
	Paper,
	Grid,
	Card,
	CardContent,
	Chip,
	Box,
	Avatar,
	Divider,
	IconButton,
	Pagination,
	Button,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Collapse,
	TextField,
	CircularProgress,
	Tabs,
	Tab,
} from "@mui/material";
import {
	ShoppingBag as ShoppingBagIcon,
	ExpandMore as ExpandMoreIcon,
	ExpandLess as ExpandLessIcon,
	LocalShipping as LocalShippingIcon,
	Payment as PaymentIcon,
	Person as PersonIcon,
	Phone as PhoneIcon,
	LocationOn as LocationOnIcon,
	CalendarToday as CalendarTodayIcon,
	Cancel as CancelIcon,
	Schedule as ScheduleIcon,
	CheckCircle as CheckCircleIcon,
	Autorenew as AutorenewIcon,
	DoneAll as DoneAllIcon,
} from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import { useOrders } from "../../hooks/useOrders";
import { orderService } from "../../services/orderService";
import { paymentService } from "../../services/paymentService";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";
import toast from "react-hot-toast";
import { tokens } from "../../theme/tokens";

const OrdersPage: React.FC = () => {
	const { orders, loading, totalPages, total, refetch } = useOrders(false);
	const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
	const [selectedOrder, setSelectedOrder] = useState<any>(null);
	const [cancelDialog, setCancelDialog] = useState<{ open: boolean; orderId: string | null }>({
		open: false,
		orderId: null,
	});
	const [cancelReason, setCancelReason] = useState("");
	const [cancelling, setCancelling] = useState(false);
	const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
	// E3: lọc đơn theo trạng thái — API my-orders đã hỗ trợ tham số status.
	const [statusFilter, setStatusFilter] = useState<string>("");

	const applyStatusFilter = (value: string) => {
		setStatusFilter(value);
		refetch({ status: value || undefined });
	};

	const handleStatusFilterChange = (_event: React.SyntheticEvent, value: string) => {
		applyStatusFilter(value);
	};

	const toggleOrderExpand = (orderId: string) => {
		setExpandedOrders((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(orderId)) {
				newSet.delete(orderId);
			} else {
				newSet.add(orderId);
			}
			return newSet;
		});
	};

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(price);
	};

	const formatDate = (dateString: string) => {
		return new Date(dateString).toLocaleDateString("vi-VN", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
		});
	};

	const getStatusConfig = (status: string) => {
		
		
		const statusConfig = {
			PENDING: {
				label: "Chờ xác nhận",
				color: "warning" as const,
				icon: <ScheduleIcon />,
				bgColor: tokens.colors.warning.bg,
				textColor: tokens.colors.warning.main,
			},
			CONFIRMED: {
				label: "Đã xác nhận",
				color: "info" as const,
				icon: <CheckCircleIcon />,
				bgColor: tokens.colors.info.bg,
				textColor: tokens.colors.info.main,
			},
			PROCESSING: {
				label: "Đang xử lý",
				color: "primary" as const,
				icon: <AutorenewIcon />,
				bgColor: tokens.colors.primary.bg,
				textColor: tokens.colors.primary.main,
			},
			SHIPPED: {
				label: "Đang giao",
				color: "primary" as const,
				icon: <LocalShippingIcon />,
				bgColor: tokens.colors.info.bg,
				textColor: tokens.colors.info.main,
			},
			DELIVERED: {
				label: "Đã giao hàng",
				color: "success" as const,
				icon: <DoneAllIcon />,
				bgColor: tokens.colors.success.bg,
				textColor: tokens.colors.success.main,
			},
			CANCELLED: {
				label: "Đã hủy",
				color: "error" as const,
				icon: <CancelIcon />,
				bgColor: tokens.colors.error.bg,
				textColor: tokens.colors.error.main,
			},
		};

		return statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;
	};

	const getPaymentMethodLabel = (method: string) => {
		const paymentMethods = {
			COD: "Thanh toán khi nhận hàng",
			MOMO: "Ví MoMo",
			BANK: "Chuyển khoản ngân hàng",
			CREDIT_CARD: "Thẻ tín dụng",
		};
		return paymentMethods[method as keyof typeof paymentMethods] || method;
	};

	const canCancelOrder = (status: string) => {
		return status === "PENDING" || status === "CONFIRMED";
	};

	const canPayAgain = (order: any) => {
		// Khớp điều kiện phía BE (order.service.ts — createMoMoPaymentForOrder):
		// chỉ đơn PENDING và thanh toán bằng MoMo mới tạo lại được liên kết MoMo.
		return order.status === "PENDING" && order.paymentMethod === "MOMO";
	};

	const handlePayAgain = async (order: any) => {
		try {
			setPayingOrderId(order.id);
			const result = await paymentService.createMoMoPaymentUrl(order.orderNumber);
			if (result.paymentUrl) {
				window.location.href = result.paymentUrl;
				return;
			}
			toast.error("Không nhận được liên kết thanh toán từ máy chủ");
		} catch (error: any) {
			logApiError("OrdersPage pay again:", error);
			toast.error(getApiErrorMessage(error, "Không thể tạo lại liên kết thanh toán"));
		} finally {
			setPayingOrderId(null);
		}
	};

	const handleOpenCancelDialog = (orderId: string) => {
		setCancelDialog({ open: true, orderId });
		setCancelReason("");
	};

	const handleCloseCancelDialog = () => {
		setCancelDialog({ open: false, orderId: null });
		setCancelReason("");
	};

	const handleCancelOrder = async () => {
		if (!cancelDialog.orderId) return;

		try {
			setCancelling(true);
			await orderService.cancelOrder(cancelDialog.orderId, cancelReason || "Khách hàng hủy đơn");
			toast.success("Hủy đơn hàng thành công!");
			handleCloseCancelDialog();
			refetch(); 
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Không thể hủy đơn hàng");
		} finally {
			setCancelling(false);
		}
	};

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Paper
					elevation={0}
					sx={{
						background: tokens.gradients.primary,
						borderRadius: 3,
						p: 4,
						mb: 4,
						color: "common.white",
					}}
				>
					<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
						<Box>
							<Typography
								variant="h4"
								component="h1"
								sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 2, mb: 1 }}
							>
								<ShoppingBagIcon sx={{ fontSize: 40 }} />
								Đơn hàng của tôi
							</Typography>
							<Typography variant="body1" sx={{ opacity: 0.9 }}>
								Theo dõi và quản lý đơn hàng của bạn
							</Typography>
						</Box>
						{total > 0 && (
							<Box
								sx={{
									bgcolor: "rgba(255,255,255,0.2)",
									backdropFilter: "blur(10px)",
									borderRadius: 2,
									px: 3,
									py: 2,
									textAlign: "center",
								}}
							>
								<Typography variant="h3" sx={{ fontWeight: 700 }}>
									{total}
								</Typography>
								<Typography variant="body2">Tổng đơn hàng</Typography>
							</Box>
						)}
					</Box>
				</Paper>

				<Paper elevation={0} sx={{ borderRadius: 3, mb: 3, px: 1 }}>
					<Tabs
						value={statusFilter}
						onChange={handleStatusFilterChange}
						variant="scrollable"
						scrollButtons="auto"
						allowScrollButtonsMobile
						aria-label="Lọc đơn hàng theo trạng thái"
					>
						<Tab value="" label="Tất cả" />
						<Tab value="PENDING" label="Chờ xác nhận" />
						<Tab value="CONFIRMED" label="Đã xác nhận" />
						<Tab value="PROCESSING" label="Đang xử lý" />
						<Tab value="SHIPPED" label="Đang giao" />
						<Tab value="DELIVERED" label="Đã giao hàng" />
						<Tab value="CANCELLED" label="Đã hủy" />
					</Tabs>
				</Paper>

				{loading ? (
					<Paper
						elevation={0}
						sx={{
							p: 8,
							textAlign: "center",
							borderRadius: 3,
							border: `2px dashed ${tokens.colors.divider}`,
						}}
					>
						<Typography variant="h6" color="text.secondary">
							Đang tải đơn hàng...
						</Typography>
					</Paper>
				) : orders.length === 0 ? (
					<Paper
						elevation={0}
						sx={{
							p: 8,
							textAlign: "center",
							borderRadius: 3,
							border: `2px dashed ${tokens.colors.divider}`,
						}}
					>
						<ShoppingBagIcon sx={{ fontSize: 80, color: "text.disabled", mb: 2 }} />
						<Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
							{statusFilter ? "Không có đơn hàng ở trạng thái này" : "Chưa có đơn hàng nào"}
						</Typography>
						<Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
							{statusFilter
								? "Thử chọn trạng thái khác để xem các đơn hàng còn lại."
								: "Bắt đầu mua sắm để tạo đơn hàng đầu tiên của bạn"}
						</Typography>
						{statusFilter ? (
							<Button variant="contained" size="large" onClick={() => applyStatusFilter("")}>
								Xem tất cả đơn hàng
							</Button>
						) : (
							<Button variant="contained" size="large" href="/">
								Khám phá sản phẩm
							</Button>
						)}
					</Paper>
				) : (
					<Grid container spacing={3}>
						{orders.map((order) => {
							const statusConfig = getStatusConfig(order.status);
							const isExpanded = expandedOrders.has(order.id);

							return (
								<Grid item xs={12} key={order.id}>
									<Card
										elevation={2}
										sx={{
											borderRadius: 3,
											overflow: "hidden",
											transition: `all ${tokens.transitions.css.normal}`,
											"&:hover": {
												boxShadow: 6,
												transform: "translateY(-4px)",
											},
											"@media (prefers-reduced-motion: reduce)": {
												transition: "none",
												"&:hover": { transform: "none" },
											},
										}}
									>
										<CardContent sx={{ p: 0 }}>
											<Box
												sx={{
													background: statusConfig.bgColor,
													p: 3,
													display: "flex",
													justifyContent: "space-between",
													alignItems: "center",
												}}
											>
												<Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
													<Avatar
														sx={{
															bgcolor: statusConfig.textColor,
															width: 56,
															height: 56,
														}}
													>
														{statusConfig.icon}
													</Avatar>
													<Box>
														<Typography
															variant="h6"
															sx={{
																fontWeight: 700,
																color: statusConfig.textColor,
															}}
														>
															#{order.orderNumber}
														</Typography>
														<Box
															sx={{
																display: "flex",
																alignItems: "center",
																gap: 1,
																mt: 0.5,
															}}
														>
															<CalendarTodayIcon
																sx={{
																	fontSize: 14,
																	color: "text.secondary",
																}}
															/>
															<Typography
																variant="body2"
																color="text.secondary"
															>
																{formatDate(order.createdAt)}
															</Typography>
														</Box>
													</Box>
												</Box>

												<Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
													<Chip
														icon={statusConfig.icon}
														label={statusConfig.label}
														sx={{
															bgcolor: statusConfig.textColor,
															color: "common.white",
															fontWeight: 600,
															fontSize: "0.875rem",
															px: 1,
														}}
													/>
													<IconButton
														onClick={() => toggleOrderExpand(order.id)}
														sx={{
															bgcolor: "background.paper",
															"&:hover": {
																bgcolor: "rgba(255,255,255,0.8)",
															},
														}}
													>
														{isExpanded ? (
															<ExpandLessIcon />
														) : (
															<ExpandMoreIcon />
														)}
													</IconButton>
												</Box>
											</Box>

											<Box sx={{ p: 3 }}>
												<Grid container spacing={2}>
													<Grid item xs={12} md={6}>
														<Box
															sx={{
																display: "flex",
																gap: 2,
																alignItems: "center",
															}}
														>
															{order.items?.[0] && (
																<Avatar
																	src={
																		order.items[0].productImage ||
																		order.items[0].product
																			?.thumbnailImage
																	}
																	alt={order.items[0].productName}
																	sx={{
																		width: 60,
																		height: 60,
																		borderRadius: 2,
																	}}
																	variant="rounded"
																/>
															)}
															<Box sx={{ flexGrow: 1 }}>
																<Typography
																	variant="body2"
																	sx={{ fontWeight: 600, mb: 0.5 }}
																>
																	{order.items?.[0]?.productName}
																</Typography>
																{order.items &&
																	order.items.length > 1 && (
																		<Chip
																			label={`+${
																				order.items.length -
																				1
																			} sản phẩm khác`}
																			size="small"
																			variant="outlined"
																			sx={{ height: 20 }}
																		/>
																	)}
															</Box>
														</Box>
													</Grid>

													<Grid item xs={12} md={6}>
														<Box
															sx={{
																textAlign: "right",
																display: "flex",
																flexDirection: "column",
																alignItems: "flex-end",
																justifyContent: "center",
																height: "100%",
															}}
														>
															<Typography
																variant="body2"
																color="text.secondary"
																sx={{ mb: 0.5 }}
															>
																Tổng tiền
															</Typography>
															<Typography
																variant="h5"
																sx={{
																	fontWeight: 700,
																	color: "primary.main",
																}}
															>
																{formatPrice(order.totalAmount)}
															</Typography>
														</Box>
													</Grid>
												</Grid>
											</Box>

											<Collapse in={isExpanded}>
												<Divider />
												<Box sx={{ p: 3, bgcolor: tokens.colors.background.default }}>
													<Grid container spacing={3}>
														<Grid item xs={12} md={6}>
															<Paper
																elevation={0}
																sx={{
																	p: 2,
																	bgcolor: "background.paper",
																	borderRadius: 2,
																}}
															>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "center",
																		gap: 1,
																		mb: 2,
																	}}
																>
																	<LocalShippingIcon color="primary" />
																	<Typography
																		variant="subtitle1"
																		sx={{ fontWeight: 600 }}
																	>
																		Thông tin giao hàng
																	</Typography>
																</Box>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "start",
																		gap: 1,
																		mb: 1,
																	}}
																>
																	<PersonIcon
																		sx={{
																			fontSize: 18,
																			color: "text.secondary",
																		}}
																	/>
																	<Typography variant="body2">
																		{order.customerName}
																	</Typography>
																</Box>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "start",
																		gap: 1,
																		mb: 1,
																	}}
																>
																	<PhoneIcon
																		sx={{
																			fontSize: 18,
																			color: "text.secondary",
																		}}
																	/>
																	<Typography variant="body2">
																		{order.shippingPhone}
																	</Typography>
																</Box>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "start",
																		gap: 1,
																	}}
																>
																	<LocationOnIcon
																		sx={{
																			fontSize: 18,
																			color: "text.secondary",
																		}}
																	/>
																	<Typography variant="body2">
																		{order.shippingAddress},{" "}
																		{order.shippingWard},{" "}
																		{order.shippingDistrict},{" "}
																		{order.shippingCity}
																	</Typography>
																</Box>
																{order.notes && (
																	<Box
																		sx={{
																			mt: 2,
																			p: 1.5,
																			bgcolor: tokens.colors.warning.bg,
																			borderRadius: 1,
																			borderLeft:
																				`4px solid ${tokens.colors.warning.main}`,
																		}}
																	>
																		<Typography
																			variant="caption"
																			color="text.secondary"
																			sx={{
																				fontStyle: "italic",
																			}}
																		>
																			Ghi chú: {order.notes}
																		</Typography>
																	</Box>
																)}
															</Paper>
														</Grid>

														<Grid item xs={12} md={6}>
															<Paper
																elevation={0}
																sx={{
																	p: 2,
																	bgcolor: "background.paper",
																	borderRadius: 2,
																}}
															>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "center",
																		gap: 1,
																		mb: 2,
																	}}
																>
																	<PaymentIcon color="primary" />
																	<Typography
																		variant="subtitle1"
																		sx={{ fontWeight: 600 }}
																	>
																		Thông tin thanh toán
																	</Typography>
																</Box>
																<Box
																	sx={{
																		display: "flex",
																		justifyContent:
																			"space-between",
																		mb: 1,
																	}}
																>
																	<Typography
																		variant="body2"
																		color="text.secondary"
																	>
																		Phương thức:
																	</Typography>
																	<Typography
																		variant="body2"
																		sx={{ fontWeight: 500 }}
																	>
																		{getPaymentMethodLabel(
																			order.paymentMethod,
																		)}
																	</Typography>
																</Box>
																<Box
																	sx={{
																		display: "flex",
																		justifyContent:
																			"space-between",
																		mb: 2,
																	}}
																>
																	<Typography
																		variant="body2"
																		color="text.secondary"
																	>
																		Trạng thái:
																	</Typography>
																	<Chip
																		label={
																			order.paymentStatus ===
																			"pending"
																				? "Chờ thanh toán"
																				: "Đã thanh toán"
																		}
																		size="small"
																		color={
																			order.paymentStatus ===
																			"pending"
																				? "warning"
																				: "success"
																		}
																		sx={{ fontWeight: 600 }}
																	/>
																</Box>
																<Divider sx={{ my: 2 }} />
																<Box
																	sx={{
																		display: "flex",
																		justifyContent:
																			"space-between",
																		mb: 0.5,
																	}}
																>
																	<Typography variant="body2">
																		Tạm tính:
																	</Typography>
																	<Typography variant="body2">
																		{formatPrice(
																			order.subtotalAmount,
																		)}
																	</Typography>
																</Box>
																{order.shippingFee > 0 && (
																	<Box
																		sx={{
																			display: "flex",
																			justifyContent:
																				"space-between",
																			mb: 0.5,
																		}}
																	>
																		<Typography variant="body2">
																			Phí vận chuyển:
																		</Typography>
																		<Typography variant="body2">
																			{formatPrice(
																				order.shippingFee,
																			)}
																		</Typography>
																	</Box>
																)}
																{order.discountAmount > 0 && (
																	<Box
																		sx={{
																			display: "flex",
																			justifyContent:
																				"space-between",
																			mb: 0.5,
																		}}
																	>
																		<Typography
																			variant="body2"
																			color="success.main"
																		>
																			Giảm giá:
																		</Typography>
																		<Typography
																			variant="body2"
																			color="success.main"
																		>
																			-
																			{formatPrice(
																				order.discountAmount,
																			)}
																		</Typography>
																	</Box>
																)}
															</Paper>
														</Grid>

														<Grid item xs={12}>
															<Paper
																elevation={0}
																sx={{
																	p: 2,
																	bgcolor: "background.paper",
																	borderRadius: 2,
																}}
															>
																<Typography
																	variant="subtitle1"
																	sx={{ fontWeight: 600, mb: 2 }}
																>
																	Sản phẩm ({order.totalItems} sản
																	phẩm)
																</Typography>
																{order.items?.map((item, index) => (
																	<Box key={item.id}>
																		{index > 0 && (
																			<Divider
																				sx={{ my: 2 }}
																			/>
																		)}
																		<Box
																			sx={{
																				display: "flex",
																				gap: 2,
																				alignItems:
																					"center",
																			}}
																		>
																			<Avatar
																				src={
																					item.productImage ||
																					item.product
																						?.thumbnailImage
																				}
																				alt={
																					item.productName
																				}
																				sx={{
																					width: 80,
																					height: 80,
																					borderRadius: 2,
																				}}
																				variant="rounded"
																			/>
																			<Box
																				sx={{ flexGrow: 1 }}
																			>
																				<Typography
																					variant="body1"
																					sx={{
																						fontWeight: 600,
																						mb: 0.5,
																					}}
																				>
																					{
																						item.productName
																					}
																				</Typography>
																				<Typography
																					variant="caption"
																					color="text.secondary"
																					display="block"
																					sx={{
																						mb: 0.5,
																					}}
																				>
																					SKU:{" "}
																					{
																						item.productSku
																					}
																				</Typography>
																				{item.productSpecs &&
																					Object.values(
																						item.productSpecs,
																					).some(
																						(spec) =>
																							spec,
																					) && (
																						<Box
																							sx={{
																								display: "flex",
																								gap: 1,
																								flexWrap:
																									"wrap",
																							}}
																						>
																							{Object.entries(
																								item.productSpecs,
																							)
																								.filter(
																									([
																										_,
																										value,
																									]) =>
																										value,
																								)
																								.map(
																									([
																										key,
																										value,
																									]) => (
																										<Chip
																											key={
																												key
																											}
																											label={`${key}: ${value}`}
																											size="small"
																											variant="outlined"
																											sx={{
																												height: 20,
																											}}
																										/>
																									),
																								)}
																						</Box>
																					)}
																			</Box>
																			<Box
																				sx={{
																					textAlign:
																						"right",
																					minWidth: 120,
																				}}
																			>
																				<Typography
																					variant="body2"
																					color="text.secondary"
																					sx={{
																						mb: 0.5,
																					}}
																				>
																					{formatPrice(
																						item.price,
																					)}{" "}
																					x{" "}
																					{item.quantity}
																				</Typography>
																				<Typography
																					variant="h6"
																					color="primary.main"
																					sx={{
																						fontWeight: 700,
																					}}
																				>
																					{formatPrice(
																						item.totalPrice,
																					)}
																				</Typography>
																			</Box>
																		</Box>
																	</Box>
																))}
															</Paper>
														</Grid>

														<Grid item xs={12}>
															<Paper
																elevation={0}
																sx={{
																	p: 2,
																	bgcolor: "background.paper",
																	borderRadius: 2,
																}}
															>
																<Typography
																	variant="subtitle1"
																	sx={{ fontWeight: 600, mb: 2 }}
																>
																	Lịch sử đơn hàng
																</Typography>
																<Box
																	sx={{
																		position: "relative",
																		pl: 3,
																	}}
																>
																	<Box
																		sx={{
																			position: "absolute",
																			left: 8,
																			top: 12,
																			bottom: 12,
																			width: 2,
																			bgcolor: tokens.colors.divider,
																		}}
																	/>

																	<Box
																		sx={{
																			position: "relative",
																			mb: 2,
																		}}
																	>
																		<Box
																			sx={{
																				position:
																					"absolute",
																				left: -20,
																				width: 16,
																				height: 16,
																				borderRadius: "50%",
																				bgcolor: "primary.main",
																				border: `3px solid ${tokens.colors.common.white}`,
																				boxShadow:
																					`0 0 0 2px ${tokens.colors.primary.bg}`,
																			}}
																		/>
																		<Typography
																			variant="body2"
																			sx={{ fontWeight: 600 }}
																		>
																			Tạo đơn
																		</Typography>
																		<Typography
																			variant="caption"
																			color="text.secondary"
																		>
																			{formatDate(
																				order.createdAt,
																			)}
																		</Typography>
																	</Box>

																	{order.confirmedAt && (
																		<Box
																			sx={{
																				position:
																					"relative",
																				mb: 2,
																			}}
																		>
																			<Box
																				sx={{
																					position:
																						"absolute",
																					left: -20,
																					width: 16,
																					height: 16,
																					borderRadius:
																						"50%",
																					bgcolor: "info.main",
																					border: `3px solid ${tokens.colors.common.white}`,
																					boxShadow:
																						`0 0 0 2px ${tokens.colors.info.bg}`,
																				}}
																			/>
																			<Typography
																				variant="body2"
																				sx={{
																					fontWeight: 600,
																				}}
																			>
																				Xác nhận
																			</Typography>
																			<Typography
																				variant="caption"
																				color="text.secondary"
																			>
																				{formatDate(
																					order.confirmedAt,
																				)}
																			</Typography>
																		</Box>
																	)}

																	{order.shippedAt && (
																		<Box
																			sx={{
																				position:
																					"relative",
																				mb: 2,
																			}}
																		>
																			<Box
																				sx={{
																					position:
																						"absolute",
																					left: -20,
																					width: 16,
																					height: 16,
																					borderRadius:
																						"50%",
																					bgcolor: "primary.main",
																					border: `3px solid ${tokens.colors.common.white}`,
																					boxShadow:
																						`0 0 0 2px ${tokens.colors.primary.bg}`,
																				}}
																			/>
																			<Typography
																				variant="body2"
																				sx={{
																					fontWeight: 600,
																				}}
																			>
																				Gửi hàng
																			</Typography>
																			<Typography
																				variant="caption"
																				color="text.secondary"
																			>
																				{formatDate(
																					order.shippedAt,
																				)}
																			</Typography>
																		</Box>
																	)}

																	{order.deliveredAt && (
																		<Box
																			sx={{
																				position:
																					"relative",
																				mb: 2,
																			}}
																		>
																			<Box
																				sx={{
																					position:
																						"absolute",
																					left: -20,
																					width: 16,
																					height: 16,
																					borderRadius:
																						"50%",
																					bgcolor: "success.main",
																					border: `3px solid ${tokens.colors.common.white}`,
																					boxShadow:
																						`0 0 0 2px ${tokens.colors.success.bg}`,
																				}}
																			/>
																			<Typography
																				variant="body2"
																				sx={{
																					fontWeight: 600,
																				}}
																			>
																				Giao hàng
																			</Typography>
																			<Typography
																				variant="caption"
																				color="text.secondary"
																			>
																				{formatDate(
																					order.deliveredAt,
																				)}
																			</Typography>
																		</Box>
																	)}

																	{order.cancelledAt && (
																		<Box
																			sx={{
																				position:
																					"relative",
																			}}
																		>
																			<Box
																				sx={{
																					position:
																						"absolute",
																					left: -20,
																					width: 16,
																					height: 16,
																					borderRadius:
																						"50%",
																					bgcolor: "error.main",
																					border: `3px solid ${tokens.colors.common.white}`,
																					boxShadow:
																						`0 0 0 2px ${tokens.colors.error.bg}`,
																				}}
																			/>
																			<Typography
																				variant="body2"
																				sx={{
																					fontWeight: 600,
																				}}
																			>
																				Hủy đơn
																			</Typography>
																			<Typography
																				variant="caption"
																				color="text.secondary"
																			>
																				{formatDate(
																					order.cancelledAt,
																				)}
																			</Typography>
																		</Box>
																	)}
																</Box>
															</Paper>
														</Grid>
													</Grid>
												</Box>
											</Collapse>

											{canCancelOrder(order.status) && (
												<Box
													sx={{
														p: 2,
														borderTop: `1px solid ${tokens.colors.divider}`,
														display: "flex",
														justifyContent: "flex-end",
													}}
												>
													{canPayAgain(order) && (
														<Button
															variant="contained"
															color="primary"
															startIcon={<PaymentIcon />}
															onClick={() => handlePayAgain(order)}
															disabled={payingOrderId === order.id}
															sx={{ minWidth: 150, mr: 1 }}
														>
															{payingOrderId === order.id ? "Đang tạo liên kết..." : "Thanh toán lại"}
														</Button>
													)}
													<Button
														variant="outlined"
														color="error"
														startIcon={<CancelIcon />}
														onClick={() => handleOpenCancelDialog(order.id)}
														sx={{ minWidth: 150 }}
													>
														Hủy đơn hàng
													</Button>
												</Box>
											)}
										</CardContent>
									</Card>
								</Grid>
							);
						})}
					</Grid>
				)}

				{totalPages > 1 && (
					<Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
						<Paper elevation={0} sx={{ p: 2, borderRadius: 3 }}>
							<Pagination
								count={totalPages}
								color="primary"
								size="large"
								showFirstButton
								showLastButton
							/>
						</Paper>
					</Box>
				)}

				<Dialog open={cancelDialog.open} onClose={handleCloseCancelDialog} maxWidth="sm" fullWidth>
					<DialogTitle>Hủy đơn hàng</DialogTitle>
					<DialogContent>
						<Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
							Bạn có chắc chắn muốn hủy đơn hàng này không? Hành động này không thể hoàn tác.
						</Typography>
						<TextField
							fullWidth
							multiline
							rows={3}
							label="Lý do hủy đơn (không bắt buộc)"
							value={cancelReason}
							onChange={(e) => setCancelReason(e.target.value)}
							placeholder="VD: Tôi muốn đổi địa chỉ giao hàng, Tôi tìm được giá tốt hơn..."
						/>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 2 }}>
						<Button onClick={handleCloseCancelDialog} disabled={cancelling}>
							Đóng
						</Button>
						<Button
							onClick={handleCancelOrder}
							variant="contained"
							color="error"
							disabled={cancelling}
							startIcon={cancelling ? <CircularProgress size={20} /> : <CancelIcon />}
						>
							{cancelling ? "Đang hủy..." : "Xác nhận hủy"}
						</Button>
					</DialogActions>
				</Dialog>
			</Container>
		</Layout>
	);
};

export default OrdersPage;
