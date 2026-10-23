import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Container, Typography, Box, Card, CardContent, Button, Alert, CircularProgress, Divider, Chip } from "@mui/material";
import { Error, Refresh, Home, ShoppingBag, SearchOff } from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import { tokens } from "../../theme/tokens";
import { orderService } from "../../services/orderService";
import { paymentService } from "../../services/paymentService";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";

const OrderFailedPage: React.FC = () => {
	const { orderNumber: paramOrderNumber } = useParams<{ orderNumber: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const [orderDetails, setOrderDetails] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [notFound, setNotFound] = useState(false);
	const [retrying, setRetrying] = useState(false);
	const [retryError, setRetryError] = useState<string | null>(null);

	// Cùng quy ước nhận diện đơn như trang thành công: BE chuyển về bằng path
	// param /order-failed/:orderNumber, hoặc query ?orderNumber= / ?orderId=
	// (xem payment.controller.ts — momoReturn). Giá trị ?orderId= là MÃ ĐƠN
	// (orderNumber), không phải UUID — bằng chứng ở order.service.ts:
	// createMoMoPayment gửi orderId = order.orderNumber cho MoMo và
	// handleMoMoCallback tra cứu theo cột orderNumber.
	const identifier =
		paramOrderNumber || searchParams.get("orderNumber") || searchParams.get("orderId") || undefined;
	const resultCode = searchParams.get("resultCode");

	// Nếu cổng thanh toán báo resultCode = 0 thì đơn đã thanh toán thành
	// công — chuyển sang trang thành công thay vì báo thất bại.
	const paymentSucceeded = resultCode === "0";

	useEffect(() => {
		if (paymentSucceeded && identifier) {
			navigate(`/order-success?orderNumber=${encodeURIComponent(identifier)}`, { replace: true });
		}
	}, [paymentSucceeded, identifier, navigate]);

	useEffect(() => {
		if (paymentSucceeded) {
			return;
		}

		if (!identifier) {
			setNotFound(true);
			setLoading(false);
			return;
		}

		let cancelled = false;

		const fetchOrderDetails = async () => {
			try {
				const order = await orderService.getOrderByNumber(identifier);
				if (!cancelled) {
					setOrderDetails(order);
				}
			} catch (error) {
				// Dự phòng: nếu giá trị nhận được là UUID của đơn thay vì mã đơn
				// thì tra thêm theo id trước khi kết luận không tìm thấy.
				try {
					const order = await orderService.getOrderById(identifier);
					if (!cancelled) {
						setOrderDetails(order);
					}
				} catch {
					if (!cancelled) {
						logApiError("OrderFailedPage fetch order details:", error);
						setNotFound(true);
					}
				}
			} finally {
				if (!cancelled) {
					setLoading(false);
				}
			}
		};

		fetchOrderDetails();

		return () => {
			cancelled = true;
		};
	}, [identifier, paymentSucceeded]);

	// Khớp điều kiện phía BE (order.service.ts — createMoMoPaymentForOrder):
	// chỉ đơn PENDING và thanh toán bằng MoMo mới tạo lại được liên kết.
	const canRetryPayment =
		!!orderDetails && orderDetails.status === "PENDING" && orderDetails.paymentMethod === "MOMO";

	const retryDisabledReason = (() => {
		if (!orderDetails) return null;
		if (orderDetails.paymentStatus === "COMPLETED") {
			return "Đơn hàng này đã được thanh toán thành công nên không cần thanh toán lại.";
		}
		if (orderDetails.status === "CANCELLED") {
			return "Đơn hàng đã bị huỷ nên không thể thanh toán lại. Vui lòng đặt đơn mới.";
		}
		if (orderDetails.paymentMethod !== "MOMO") {
			return "Đơn hàng này không thanh toán qua MoMo nên không có liên kết thanh toán lại.";
		}
		if (orderDetails.status !== "PENDING") {
			return `Đơn hàng đang ở trạng thái ${orderDetails.status} nên không thể thanh toán lại.`;
		}
		return null;
	})();

	const handleRetryPayment = async () => {
		if (!orderDetails || !canRetryPayment || retrying) return;

		try {
			setRetrying(true);
			setRetryError(null);
			const result = await paymentService.createMoMoPaymentUrl(orderDetails.orderNumber);
			if (result.paymentUrl) {
				window.location.href = result.paymentUrl;
				return;
			}
			setRetryError("Máy chủ không trả về liên kết thanh toán. Vui lòng thử lại sau.");
		} catch (error: any) {
			logApiError("OrderFailedPage retry payment:", error);
			setRetryError(
				getApiErrorMessage(error, "Không thể tạo lại liên kết thanh toán. Vui lòng thử lại sau."),
			);
		} finally {
			setRetrying(false);
		}
	};

	if (loading || paymentSucceeded) {
		return (
			<Layout>
				<Container maxWidth="sm" sx={{ mt: 4, textAlign: "center" }}>
					<CircularProgress />
					<Typography variant="h6" sx={{ mt: 2 }}>
						Đang tải thông tin đơn hàng...
					</Typography>
				</Container>
			</Layout>
		);
	}

	if (notFound) {
		return (
			<Layout>
				<Container maxWidth="md" sx={{ py: 4 }}>
					<Card sx={{ textAlign: "center", mb: 4 }}>
						<CardContent sx={{ py: 4 }}>
							<Box
								sx={{
									width: 96,
									height: 96,
									borderRadius: "50%",
									bgcolor: tokens.colors.warning.bg,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									mx: "auto",
									mb: 2,
								}}
							>
								<SearchOff sx={{ fontSize: 56, color: "warning.main" }} />
							</Box>
							<Typography variant="h4" gutterBottom>
								Không tìm thấy thông tin đơn hàng
							</Typography>
							<Alert severity="warning" sx={{ mb: 3, textAlign: "left" }}>
								Hệ thống không tra được đơn hàng từ liên kết này (liên kết có thể thiếu mã
								đơn, hoặc phiên đăng nhập đã thay đổi). Hãy kiểm tra trạng thái đơn trong
								trang đơn hàng của tôi — nếu đơn còn ở trạng thái chờ thanh toán, bạn có thể
								thanh toán lại ngay tại đó.
							</Alert>
							<Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
								<Button
									variant="contained"
									startIcon={<ShoppingBag />}
									onClick={() => navigate("/orders")}
									size="large"
								>
									Xem đơn hàng của tôi
								</Button>
								<Button
									variant="outlined"
									startIcon={<Home />}
									onClick={() => navigate("/")}
									size="large"
								>
									Về trang chủ
								</Button>
							</Box>
						</CardContent>
					</Card>
				</Container>
			</Layout>
		);
	}

	return (
		<Layout>
			<Container maxWidth="md" sx={{ py: 4 }}>
				<Card sx={{ textAlign: "center", mb: 4 }}>
					<CardContent sx={{ py: 4 }}>
						<Box
							sx={{
								width: 96,
								height: 96,
								borderRadius: "50%",
								bgcolor: tokens.colors.error.bg,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								mx: "auto",
								mb: 2,
							}}
						>
							<Error sx={{ fontSize: 56, color: "error.main" }} />
						</Box>
						<Typography variant="h4" gutterBottom color="error.main">
							Thanh toán thất bại!
						</Typography>
						<Typography variant="h6" color="text.secondary" sx={{ mb: 3 }}>
							Rất tiếc, quá trình thanh toán của bạn không thành công
						</Typography>

						<Alert severity="error" sx={{ mb: 3 }}>
							Đơn hàng chưa được thanh toán. Vui lòng thử lại hoặc chọn phương thức thanh toán
							khác.
						</Alert>
					</CardContent>
				</Card>

				{orderDetails && (
					<Card sx={{ mb: 4 }}>
						<CardContent>
							<Typography variant="h6" gutterBottom>
								Chi tiết đơn hàng
							</Typography>
							<Divider sx={{ mb: 2 }} />

							<Box sx={{ mb: 2 }}>
								<Typography>
									<strong>Mã đơn hàng:</strong> {orderDetails.orderNumber}
								</Typography>
								<Typography>
									<strong>Trạng thái:</strong>
									<Chip
										size="small"
										color="warning"
										sx={{ ml: 1, fontWeight: 600 }}
										label={orderDetails.status === "PENDING"
										? "Chờ thanh toán"
										: orderDetails.status}
									/>
								</Typography>
								<Typography>
									<strong>Phương thức thanh toán:</strong> {orderDetails.paymentMethod}
								</Typography>
								<Typography>
									<strong>Trạng thái thanh toán:</strong>
									<Chip
										size="small"
										color="error"
										sx={{ ml: 1, fontWeight: 600 }}
										label={orderDetails.paymentStatus === "FAILED"
										? "Thanh toán thất bại"
										: orderDetails.paymentStatus}
									/>
								</Typography>
								<Typography>
									<strong>Tổng tiền:</strong> {orderDetails.totalAmount?.toLocaleString()}{" "}
									VND
								</Typography>
							</Box>
						</CardContent>
					</Card>
				)}

				{retryError && (
					<Alert severity="error" sx={{ mb: 3 }}>
						{retryError}
					</Alert>
				)}

				<Box sx={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap" }}>
					<Button
						variant="contained"
						startIcon={retrying ? <CircularProgress size={20} color="inherit" /> : <Refresh />}
						onClick={handleRetryPayment}
						size="large"
						color="primary"
						disabled={!canRetryPayment || retrying}
					>
						{retrying ? "Đang tạo liên kết..." : "Thử thanh toán lại"}
					</Button>
					<Button
						variant="outlined"
						startIcon={<ShoppingBag />}
						onClick={() => navigate("/orders")}
						size="large"
					>
						Xem đơn hàng
					</Button>
					<Button variant="outlined" startIcon={<Home />} onClick={() => navigate("/")} size="large">
						Về trang chủ
					</Button>
				</Box>

				{retryDisabledReason && (
					<Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: "center" }}>
						{retryDisabledReason}
					</Typography>
				)}
			</Container>
		</Layout>
	);
};

export default OrderFailedPage;
