import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Container, Typography, Box, Card, CardContent, Button, Alert, CircularProgress, Divider, Chip } from "@mui/material";
import { CheckCircle, ShoppingBag, Home, SearchOff } from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import { tokens } from "../../theme/tokens";
import { orderService } from "../../services/orderService";
import { logApiError } from "../../utils/apiError";

const OrderSuccessPage: React.FC = () => {
	const { orderNumber: paramOrderNumber } = useParams<{ orderNumber: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const [orderDetails, setOrderDetails] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [notFound, setNotFound] = useState(false);

	// BE chuyển về trang này bằng nhiều dạng (xem payment.controller.ts —
	// momoReturn, và order.service.ts — createMoMoPayment/redirectUrl):
	//   /order-success/:orderNumber            (path param)
	//   /order-success?orderNumber=<mã đơn>    (redirectUrl cấp cho MoMo)
	//   /order-success?orderId=<mã đơn>&status=success
	// Giá trị của ?orderId= là MÃ ĐƠN (orderNumber), không phải UUID: BE gửi
	// orderId cho MoMo chính là order.orderNumber (createMoMoPayment) và khi
	// callback về cũng tra cứu theo cột orderNumber (handleMoMoCallback).
	const identifier =
		paramOrderNumber || searchParams.get("orderNumber") || searchParams.get("orderId") || undefined;
	const resultCode = searchParams.get("resultCode");

	// Cổng MoMo (kể cả bản mock) trả user về redirectUrl là trang này kèm
	// resultCode khác 0 khi thanh toán thất bại — đó là đơn thất bại, không
	// phải thành công, nên chuyển sang trang thất bại kèm mã đơn.
	const paymentFailed = resultCode !== null && resultCode !== "0";

	useEffect(() => {
		if (paymentFailed && identifier) {
			navigate(`/order-failed?orderNumber=${encodeURIComponent(identifier)}`, { replace: true });
		}
	}, [paymentFailed, identifier, navigate]);

	useEffect(() => {
		if (paymentFailed) {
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
						logApiError("OrderSuccessPage fetch order details:", error);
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
	}, [identifier, paymentFailed]);

	if (loading || paymentFailed) {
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
								đơn, hoặc phiên đăng nhập đã thay đổi). Nếu bạn vừa thanh toán, hãy kiểm tra
								trạng thái đơn trong trang đơn hàng của tôi trước khi thanh toán lại để tránh
								bị tính tiền hai lần.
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
								bgcolor: tokens.colors.success.bg,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								mx: "auto",
								mb: 2,
							}}
						>
							<CheckCircle sx={{ fontSize: 56, color: "success.main" }} />
						</Box>
						<Typography variant="h4" gutterBottom color="success.main">
							Thanh toán thành công!
						</Typography>
						<Typography variant="h6" color="text.secondary" sx={{ mb: 3 }}>
							Cảm ơn bạn đã tin tưởng và mua hàng tại cửa hàng
						</Typography>

						<Alert severity="success" sx={{ mb: 3 }}>
							Đơn hàng của bạn đã được xác nhận và đang được chuẩn bị giao hàng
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
										color="info"
										sx={{ ml: 1, fontWeight: 600 }}
										label={orderDetails.status === "CONFIRMED"
										? "Đã xác nhận"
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
										color="success"
										sx={{ ml: 1, fontWeight: 600 }}
										label={orderDetails.paymentStatus === "COMPLETED"
										? "Đã thanh toán"
										: orderDetails.paymentStatus}
									/>
								</Typography>
								<Typography>
									<strong>Tổng tiền:</strong> {orderDetails.totalAmount?.toLocaleString()}{" "}
									VND
								</Typography>
								<Typography>
									<strong>Địa chỉ giao hàng:</strong> {orderDetails.shippingAddress}
								</Typography>
								<Typography>
									<strong>Số điện thoại:</strong> {orderDetails.shippingPhone}
								</Typography>
							</Box>
						</CardContent>
					</Card>
				)}

				<Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
					<Button
						variant="contained"
						startIcon={<ShoppingBag />}
						onClick={() => navigate("/orders")}
						size="large"
					>
						Xem đơn hàng của tôi
					</Button>
					<Button variant="outlined" startIcon={<Home />} onClick={() => navigate("/")} size="large">
						Về trang chủ
					</Button>
				</Box>
			</Container>
		</Layout>
	);
};

export default OrderSuccessPage;
