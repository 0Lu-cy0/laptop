import React, { useEffect, useState } from "react";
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
	Button,
	CircularProgress,
} from "@mui/material";
import {
	ArrowBack as ArrowBackIcon,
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
	ErrorOutline as ErrorOutlineIcon,
	ReceiptLong as ReceiptLongIcon,
} from "@mui/icons-material";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import { orderService } from "../../services/orderService";
import { paymentService } from "../../services/paymentService";
import toast from "react-hot-toast";
import { Order } from "../../types";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";
import { tokens } from "../../theme/tokens";

const OrderDetailPage: React.FC = () => {
	const { orderNumber } = useParams<{ orderNumber: string }>();
	const navigate = useNavigate();
	const [order, setOrder] = useState<Order | null>(null);
	const [loading, setLoading] = useState(true);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [paying, setPaying] = useState(false);

	useEffect(() => {
		let cancelled = false;

		const loadOrder = async () => {
			if (!orderNumber) {
				setErrorMessage("Không tìm thấy đơn hàng");
				setLoading(false);
				return;
			}
			setLoading(true);
			setErrorMessage(null);
			try {
				const data = await orderService.getOrderByNumber(orderNumber);
				if (!cancelled) {
					setOrder(data);
				}
			} catch (error: any) {
				logApiError("OrderDetailPage: load order failed", error);
				if (!cancelled) {
					setOrder(null);
					setErrorMessage(getApiErrorMessage(error, "Không thể tải chi tiết đơn hàng"));
				}
			} finally {
				if (!cancelled) {
					setLoading(false);
				}
			}
		};

		loadOrder();
		return () => {
			cancelled = true;
		};
	}, [orderNumber]);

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

	const getPaymentStatusConfig = (paymentStatus: string) => {
		switch (paymentStatus) {
			case "completed":
				return { label: "Đã thanh toán", color: "success" as const };
			case "failed":
				return { label: "Thanh toán thất bại", color: "error" as const };
			case "refunded":
				return { label: "Đã hoàn tiền", color: "info" as const };
			case "cancelled":
				return { label: "Đã hủy thanh toán", color: "default" as const };
			case "pending":
			default:
				return { label: "Chờ thanh toán", color: "warning" as const };
		}
	};

	const backButton = (
		<Button
			startIcon={<ArrowBackIcon />}
			onClick={() => navigate("/orders")}
			sx={{ mb: 3, fontWeight: 600 }}
		>
			Quay lại danh sách đơn hàng
		</Button>
	);

	if (loading) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 4 }}>
					{backButton}
					<Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
						<CircularProgress />
					</Box>
				</Container>
			</Layout>
		);
	}

	if (errorMessage || !order) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 4 }}>
					{backButton}
					<Paper
						elevation={0}
						sx={{
							p: 5,
							textAlign: "center",
							borderRadius: 3,
							bgcolor: tokens.colors.error.bg,
						}}
					>
						<ErrorOutlineIcon sx={{ fontSize: 56, color: tokens.colors.error.main, mb: 2 }} />
						<Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
							Không thể hiển thị đơn hàng
						</Typography>
						<Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
							{errorMessage || "Không tìm thấy đơn hàng"}
						</Typography>
						<Button variant="contained" onClick={() => navigate("/orders")}>
							Về danh sách đơn hàng
						</Button>
					</Paper>
				</Container>
			</Layout>
		);
	}

	const statusConfig = getStatusConfig(order.status);
	const paymentStatusConfig = getPaymentStatusConfig(order.paymentStatus);

	// E3: nút thanh toán lại ngay tại chi tiết đơn — cùng điều kiện với thẻ
	// đơn ở danh sách (BE chỉ tạo lại liên kết MoMo cho đơn PENDING + MoMo).
	const canPayAgain = order.status === "PENDING" && order.paymentMethod === "MOMO";

	const handlePayAgain = async () => {
		try {
			setPaying(true);
			const result = await paymentService.createMoMoPaymentUrl(order.orderNumber);
			if (result.paymentUrl) {
				window.location.href = result.paymentUrl;
				return;
			}
			toast.error("Không nhận được liên kết thanh toán từ máy chủ");
		} catch (error: any) {
			logApiError("OrderDetailPage pay again:", error);
			toast.error(getApiErrorMessage(error, "Không thể tạo lại liên kết thanh toán"));
		} finally {
			setPaying(false);
		}
	};

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				{backButton}

				<Card elevation={2} sx={{ borderRadius: 3, overflow: "hidden", mb: 3 }}>
					<CardContent sx={{ p: 0 }}>
						<Box
							sx={{
								background: statusConfig.bgColor,
								p: 3,
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
								flexWrap: "wrap",
								gap: 2,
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
										sx={{ fontWeight: 700, color: statusConfig.textColor }}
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
											sx={{ fontSize: 14, color: "text.secondary" }}
										/>
										<Typography variant="body2" color="text.secondary">
											Đặt ngày {formatDate(order.createdAt)}
										</Typography>
									</Box>
								</Box>
							</Box>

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
						</Box>
					</CardContent>
				</Card>

				<Grid container spacing={3}>
					<Grid item xs={12} md={6}>
						<Paper elevation={2} sx={{ p: 3, borderRadius: 3, height: "100%" }}>
							<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
								<LocalShippingIcon color="primary" />
								<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
									Thông tin giao hàng
								</Typography>
							</Box>
							<Box sx={{ display: "flex", alignItems: "start", gap: 1, mb: 1 }}>
								<PersonIcon sx={{ fontSize: 18, color: "text.secondary" }} />
								<Typography variant="body2">{order.customerName}</Typography>
							</Box>
							<Box sx={{ display: "flex", alignItems: "start", gap: 1, mb: 1 }}>
								<PhoneIcon sx={{ fontSize: 18, color: "text.secondary" }} />
								<Typography variant="body2">{order.shippingPhone}</Typography>
							</Box>
							<Box sx={{ display: "flex", alignItems: "start", gap: 1 }}>
								<LocationOnIcon sx={{ fontSize: 18, color: "text.secondary" }} />
								<Typography variant="body2">
									{order.shippingAddress}, {order.shippingWard},{" "}
									{order.shippingDistrict}, {order.shippingCity}
								</Typography>
							</Box>
							{order.notes && (
								<Box
									sx={{
										mt: 2,
										p: 1.5,
										bgcolor: tokens.colors.warning.bg,
										borderRadius: 1,
										borderLeft: `4px solid ${tokens.colors.warning.main}`,
									}}
								>
									<Typography
										variant="caption"
										color="text.secondary"
										sx={{ fontStyle: "italic" }}
									>
										Ghi chú: {order.notes}
									</Typography>
								</Box>
							)}
						</Paper>
					</Grid>

					<Grid item xs={12} md={6}>
						<Paper elevation={2} sx={{ p: 3, borderRadius: 3, height: "100%" }}>
							<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
								<PaymentIcon color="primary" />
								<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
									Thông tin thanh toán
								</Typography>
							</Box>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: 1,
								}}
							>
								<Typography variant="body2" color="text.secondary">
									Phương thức:
								</Typography>
								<Typography variant="body2" sx={{ fontWeight: 500 }}>
									{getPaymentMethodLabel(order.paymentMethod)}
								</Typography>
							</Box>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									mb: 2,
								}}
							>
								<Typography variant="body2" color="text.secondary">
									Trạng thái:
								</Typography>
								<Chip
									label={paymentStatusConfig.label}
									size="small"
									color={paymentStatusConfig.color}
									sx={{ fontWeight: 600 }}
								/>
							</Box>
							<Divider sx={{ my: 2 }} />
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: 0.5,
								}}
							>
								<Typography variant="body2">Tạm tính:</Typography>
								<Typography variant="body2">
									{formatPrice(order.subtotalAmount)}
								</Typography>
							</Box>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: 0.5,
								}}
							>
								<Typography variant="body2">Phí vận chuyển:</Typography>
								<Typography variant="body2">
									{formatPrice(order.shippingFee)}
								</Typography>
							</Box>
							{order.taxAmount > 0 && (
								<Box
									sx={{
										display: "flex",
										justifyContent: "space-between",
										mb: 0.5,
									}}
								>
									<Typography variant="body2">Thuế:</Typography>
									<Typography variant="body2">
										{formatPrice(order.taxAmount)}
									</Typography>
								</Box>
							)}
							{order.discountAmount > 0 && (
								<Box
									sx={{
										display: "flex",
										justifyContent: "space-between",
										mb: 0.5,
									}}
								>
									<Typography variant="body2" color="success.main">
										Giảm giá:
									</Typography>
									<Typography variant="body2" color="success.main">
										-{formatPrice(order.discountAmount)}
									</Typography>
								</Box>
							)}
							<Divider sx={{ my: 2 }} />
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
								}}
							>
								<Typography variant="body1" sx={{ fontWeight: 600 }}>
									Tổng tiền:
								</Typography>
								<Typography
									variant="h6"
									sx={{ fontWeight: 700, color: "primary.main" }}
								>
									{formatPrice(order.totalAmount)}
								</Typography>
							</Box>
							{canPayAgain && (
								<Button
									variant="contained"
									fullWidth
									size="large"
									startIcon={<PaymentIcon />}
									disabled={paying}
									onClick={handlePayAgain}
									sx={{ mt: 3, minHeight: 44 }}
								>
									{paying ? "Đang tạo liên kết..." : "Thanh toán lại"}
								</Button>
							)}
						</Paper>
					</Grid>

					<Grid item xs={12}>
						<Paper elevation={2} sx={{ p: 3, borderRadius: 3 }}>
							<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
								<ReceiptLongIcon color="primary" />
								<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
									Sản phẩm ({order.totalItems} sản phẩm)
								</Typography>
							</Box>
							{order.items?.map((item, index) => (
								<Box key={item.id}>
									{index > 0 && <Divider sx={{ my: 2 }} />}
									<Box
										sx={{
											display: "flex",
											gap: 2,
											alignItems: "center",
										}}
									>
										<Avatar
											src={item.productImage || item.product?.thumbnailImage}
											alt={item.productName}
											sx={{ width: 80, height: 80, borderRadius: 2 }}
											variant="rounded"
										/>
										<Box sx={{ flexGrow: 1 }}>
											<Typography
												variant="body1"
												sx={{ fontWeight: 600, mb: 0.5 }}
											>
												{item.productName}
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
												display="block"
											>
												SKU: {item.productSku}
											</Typography>
											<Typography
												variant="body2"
												color="text.secondary"
												sx={{ mt: 0.5 }}
											>
												{formatPrice(item.price)} × {item.quantity}
											</Typography>
										</Box>
										<Box sx={{ textAlign: "right", minWidth: 120 }}>
											<Typography variant="body2" color="text.secondary">
												Thành tiền
											</Typography>
											<Typography
												variant="body1"
												sx={{ fontWeight: 700, color: "primary.main" }}
											>
												{formatPrice(item.totalPrice)}
											</Typography>
										</Box>
									</Box>
								</Box>
							))}
						</Paper>
					</Grid>
				</Grid>
			</Container>
		</Layout>
	);
};

export default OrderDetailPage;
