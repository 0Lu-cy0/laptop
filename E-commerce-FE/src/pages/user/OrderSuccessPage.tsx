import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Container, Typography, Box, Card, CardContent, Button, Alert, CircularProgress, Divider, Chip } from "@mui/material";
import { CheckCircle, ShoppingBag, Home, SearchOff, HourglassTop } from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import { tokens } from "../../theme/tokens";
import { orderService } from "../../services/orderService";
import { paymentService } from "../../services/paymentService";
import { logApiError } from "../../utils/apiError";

// A10: trạng thái thanh toán hiển thị lấy từ BE, không suy từ URL.
const paymentChip = (paymentStatus?: string) => {
	switch ((paymentStatus || "").toLowerCase()) {
		case "completed":
			return { label: "Đã thanh toán", color: "success" as const };
		case "failed":
			return { label: "Thanh toán thất bại", color: "error" as const };
		case "refunded":
			return { label: "Đã hoàn tiền", color: "info" as const };
		case "cancelled":
			return { label: "Đã hủy thanh toán", color: "default" as const };
		default:
			return { label: "Chờ thanh toán", color: "warning" as const };
	}
};

const OrderSuccessPage: React.FC = () => {
	const { orderNumber: paramOrderNumber } = useParams<{ orderNumber: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const [orderDetails, setOrderDetails] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [notFound, setNotFound] = useState(false);
	// "paid" chỉ khi BE xác nhận paymentStatus=completed; còn lại là
	// "pending" (đơn đã đặt nhưng chưa ghi nhận đã thanh toán).
	const [outcome, setOutcome] = useState<"paid" | "pending">("pending");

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

	useEffect(() => {
		if (!identifier) {
			setNotFound(true);
			setLoading(false);
			return;
		}

		let cancelled = false;
		let decided: "paid" | "pending" | null = null;

		// Quyết định cách hiển thị từ trạng thái do BE trả về. Trả false khi
		// đơn đã hủy/thanh toán thất bại — trường hợp đó thuộc trang thất bại.
		const applyStatus = (status: string, paymentStatus: string): boolean => {
			const ps = (paymentStatus || "").toLowerCase();
			if (ps === "completed") {
				decided = "paid";
				setOutcome("paid");
				return true;
			}
			if (status === "CANCELLED" || ps === "failed") {
				navigate(`/order-failed?orderNumber=${encodeURIComponent(identifier)}`, {
					replace: true,
				});
				return false;
			}
			decided = "pending";
			setOutcome("pending");
			return true;
		};

		const load = async () => {
			try {
				// Quay về từ cổng thanh toán (có resultCode): xác nhận qua
				// confirm-from-return theo hợp đồng FIX_B — nguồn sự thật là
				// status/paymentStatus endpoint trả về, không phải resultCode
				// trên URL (resultCode giả/không khớp sẽ bị trạng thái thật
				// trong DB phủ quyết).
				if (resultCode !== null) {
					try {
						const conf = await paymentService.confirmFromReturn(identifier, resultCode);
						if (cancelled) return;
						if (!applyStatus(conf.status, conf.paymentStatus)) return;
					} catch (confirmError) {
						// Không xác nhận được qua endpoint (vd. phiên không phải
						// chủ đơn) thì đối chiếu trực tiếp trạng thái trong DB.
						logApiError("OrderSuccessPage confirm-from-return:", confirmError);
					}
				}

				try {
					const order = await orderService.getOrderByNumber(identifier);
					if (cancelled) return;
					setOrderDetails(order);
					if (decided === null && !applyStatus(order.status, order.paymentStatus)) return;
				} catch {
					// Dự phòng: nếu giá trị nhận được là UUID của đơn thay vì mã
					// đơn thì tra thêm theo id trước khi kết luận không tìm thấy.
					try {
						const order = await orderService.getOrderById(identifier);
						if (cancelled) return;
						setOrderDetails(order);
						if (decided === null && !applyStatus(order.status, order.paymentStatus)) return;
					} catch (error) {
						if (!cancelled) {
							logApiError("OrderSuccessPage fetch order details:", error);
							setNotFound(true);
						}
					}
				}
			} finally {
				if (!cancelled) {
					setLoading(false);
				}
			}
		};

		load();

		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [identifier, resultCode]);

	if (loading) {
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

	const detailsCard = orderDetails && (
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
							color={paymentChip(orderDetails.paymentStatus).color}
							sx={{ ml: 1, fontWeight: 600 }}
							label={paymentChip(orderDetails.paymentStatus).label}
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
	);

	const actionButtons = (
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
	);

	if (outcome === "pending") {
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
									bgcolor: tokens.colors.info.bg,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									mx: "auto",
									mb: 2,
								}}
							>
								<HourglassTop sx={{ fontSize: 56, color: "info.main" }} />
							</Box>
							<Typography variant="h4" gutterBottom color="info.main">
								Đặt hàng thành công — đang chờ xác nhận
							</Typography>
							<Typography variant="h6" color="text.secondary" sx={{ mb: 3 }}>
								Đơn hàng của bạn đã được ghi nhận
							</Typography>

							<Alert severity="info" sx={{ mb: 3, textAlign: "left" }}>
								Đơn hàng chưa được ghi nhận là đã thanh toán. Nếu bạn thanh toán bằng
								MoMo, trạng thái sẽ cập nhật ngay khi cổng thanh toán xác nhận; nếu
								thanh toán khi nhận hàng (COD), bạn chỉ cần chuẩn bị tiền mặt khi
								nhận hàng. Hãy kiểm tra trạng thái ở trang đơn hàng trước khi thanh
								toán lại để tránh bị tính tiền hai lần.
							</Alert>
						</CardContent>
					</Card>

					{detailsCard}

					{actionButtons}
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

				{detailsCard}

				{actionButtons}
			</Container>
		</Layout>
	);
};

export default OrderSuccessPage;
