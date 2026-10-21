import React, { useState, useEffect } from "react";
import {
	Box,
	Card,
	CardContent,
	TextField,
	Button,
	Grid,
	FormControl,
	FormControlLabel,
	RadioGroup,
	Radio,
	Typography,
	CircularProgress,
	Divider,
	Alert,
	Chip,
} from "@mui/material";
import { Discount, LocalShipping, Payments, PhoneAndroid } from "@mui/icons-material";
import { useForm, Controller } from "react-hook-form";
import toast from "react-hot-toast";
import { orderService } from "../../services/orderService";
import { couponService, CouponSuggestion } from "../../services/couponService";

interface BuyNowFormProps {
	productId: string;
	productName: string;
	productPrice: number;
	productImage?: string;
	categoryId?: string;
	brandId?: string;
}

interface OrderFormData {
	quantity: number;
	paymentMethod: "MOMO" | "COD";
	notes: string;
	couponCode: string;
}

const BuyNowForm: React.FC<BuyNowFormProps> = ({
	productId,
	productName,
	productPrice,
	productImage,
	categoryId,
	brandId,
}) => {
	const [loading, setLoading] = useState(false);
	const [orderResult, setOrderResult] = useState<any>(null);
	const [couponSuggestions, setCouponSuggestions] = useState<CouponSuggestion[]>([]);
	const [selectedCoupon, setSelectedCoupon] = useState<string | null>(null);
	const [couponDiscount, setCouponDiscount] = useState(0);

	const {
		control,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<OrderFormData>({
		defaultValues: {
			quantity: 1,
			paymentMethod: "COD",
			notes: "",
			couponCode: "",
		},
	});

	const quantity = watch("quantity");
	const shippingFee = 50000; // Fixed for BuyNow (sử dụng default address)
	const taxRate = 0.1; // 10%

	const subtotal = productPrice * quantity;
	const taxAmount = Math.round(subtotal * taxRate);
	const total = subtotal + shippingFee + taxAmount - couponDiscount;

	// Load coupon suggestions
	useEffect(() => {
		const loadCouponSuggestions = async () => {
			try {
				console.log("🎟️ Loading coupon suggestions for:", {
					orderTotal: subtotal,
					productId,
					categoryId,
					brandId,
					quantity,
					price: productPrice,
				});
				const suggestions = await couponService.getSuggestedCoupons({
					orderTotal: subtotal,
					items: [
						{
							productId,
							categoryId,
							brandId,
							quantity,
							price: productPrice,
						},
					],
				});
				console.log("✅ Coupon suggestions received:", suggestions);
				setCouponSuggestions(suggestions.slice(0, 3)); // Top 3
			} catch (error) {
				console.error("❌ Failed to load coupon suggestions:", error);
			}
		};

		if (productId && subtotal > 0) {
			loadCouponSuggestions();
		}
	}, [productId, quantity, subtotal, categoryId, brandId, productPrice]);

	// Apply coupon
	const applyCoupon = (suggestion: CouponSuggestion) => {
		if (!suggestion.canApply) {
			toast.error(suggestion.reason || "Không thể áp dụng coupon này");
			return;
		}
		setSelectedCoupon(suggestion.coupon.code);
		setCouponDiscount(suggestion.discount);
		toast.success(`Đã áp dụng mã ${suggestion.coupon.code}`);
	};

	// Remove coupon
	const removeCoupon = () => {
		setSelectedCoupon(null);
		setCouponDiscount(0);
		toast.success("Đã xóa mã giảm giá");
	};

	// Check payment status after MoMo redirect
	const checkPaymentStatus = async (orderNumber: string) => {
		try {
			const response = await fetch(`http://localhost:3052/api/payment/status/${orderNumber}`, {
				credentials: "include",
			});
			const result = await response.json();

			if (result.data.paymentStatus === "COMPLETED" && result.data.status === "CONFIRMED") {
				// Thanh toán thành công - redirect đến success page
				window.location.href = `/order-success/${orderNumber}`;
			} else if (result.data.paymentStatus === "FAILED") {
				// Thanh toán thất bại
				window.location.href = `/order-failed/${orderNumber}`;
			} else {
				// Vẫn đang pending - tiếp tục check
				setTimeout(() => checkPaymentStatus(orderNumber), 2000);
			}
		} catch (error) {
			console.error("Check payment status error:", error);
		}
	};

	const onSubmit = async (data: OrderFormData) => {
		try {
			setLoading(true);

			const orderData = {
				productId,
				quantity: data.quantity,
				paymentMethod: data.paymentMethod,
				notes: data.notes,
				...(selectedCoupon && { couponCode: selectedCoupon }), // Use selected coupon
			};
			console.log("Sending order data:", orderData);
			const result = await orderService.buyNow(orderData);
			console.log("Order result:", result);

			if (result.success) {
				setOrderResult(result);

				// Nếu là MOMO và có paymentUrl thì redirect
				if (data.paymentMethod === "MOMO" && result.data.paymentUrl) {
					toast.success("Đang chuyển đến trang thanh toán MOMO...");
					// Bắt đầu check payment status
					const orderNumber = result.data.order.orderNumber;
					setTimeout(() => checkPaymentStatus(orderNumber), 3000); // Check sau 3s
					// Delay một chút để người dùng thấy thông báo rồi redirect
					setTimeout(() => {
						window.location.href = result.data.paymentUrl!;
					}, 1000);
				} else {
					// COD hoặc không có paymentUrl
					toast.success(result.message);
				}
			} else {
				toast.error(result.message || "Có lỗi xảy ra");
			}
		} catch (error: any) {
			console.error("Order error:", error);
			console.error("Error details:", error.response?.data);
			const errorMessage =
				error.response?.data?.message || error.message || "Không thể đặt hàng. Vui lòng thử lại.";
			toast.error(errorMessage);
		} finally {
			setLoading(false);
		}
	};

	if (orderResult) {
		return (
			<Card sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
				<CardContent>
					<Alert severity="success" sx={{ mb: 3 }}>
						<Typography variant="h6" gutterBottom>
							Đặt hàng thành công!
						</Typography>
						<Typography variant="body2">{orderResult.message}</Typography>
					</Alert>

					<Typography variant="h6" gutterBottom>
						Chi tiết đơn hàng
					</Typography>

					<Box sx={{ mb: 2 }}>
						<Typography>
							<strong>Mã đơn:</strong> {orderResult.data.order.orderNumber}
						</Typography>
						<Typography>
							<strong>Sản phẩm:</strong> {orderResult.data.product.name}
						</Typography>
						<Typography>
							<strong>Trạng thái:</strong> {orderResult.data.order.status}
						</Typography>
						<Typography>
							<strong>Thanh toán:</strong> {orderResult.data.order.paymentMethod}
						</Typography>
						<Typography>
							<strong>Tổng tiền:</strong> {orderResult.data.order.totalAmount.toLocaleString()} VND
						</Typography>
					</Box>

					{orderResult.data.paymentMethod === "MOMO" && orderResult.data.paymentUrl && (
						<Button
							variant="contained"
							color="primary"
							fullWidth
							onClick={() => window.open(orderResult.data.paymentUrl, "_blank")}
							sx={{ mt: 2 }}
						>
							Thanh toán ngay với MoMo
						</Button>
					)}

					<Button variant="outlined" fullWidth onClick={() => setOrderResult(null)} sx={{ mt: 1 }}>
						Đặt đơn hàng mới
					</Button>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
			<CardContent>
				<Typography variant="h5" gutterBottom>
					Mua ngay
				</Typography>

				{/* Product Info */}
				<Box sx={{ mb: 3, p: 2, bgcolor: "background.default", borderRadius: 1 }}>
					<Grid container spacing={2} alignItems="center">
						{productImage && (
							<Grid item xs={3}>
								<img
									src={productImage}
									alt={productName}
									style={{ width: "100%", borderRadius: "var(--radius-md)" }}
								/>
							</Grid>
						)}
						<Grid item xs={productImage ? 9 : 12}>
							<Typography variant="h6">{productName}</Typography>
							<Typography variant="h5" color="primary">
								{productPrice.toLocaleString()} VND
							</Typography>
						</Grid>
					</Grid>
				</Box>

				<Box component="form" onSubmit={handleSubmit(onSubmit)}>
					{/* Quantity */}
					<Grid container spacing={3}>
						<Grid item xs={12} sm={6}>
							<Controller
								name="quantity"
								control={control}
								rules={{
									required: "Số lượng là bắt buộc",
									min: { value: 1, message: "Số lượng phải lớn hơn 0" },
								}}
								render={({ field }) => (
									<TextField
										{...field}
										label="Số lượng"
										type="number"
										fullWidth
										error={!!errors.quantity}
										helperText={errors.quantity?.message}
										inputProps={{ min: 1 }}
									/>
								)}
							/>
						</Grid>

						{/* Payment Method */}
						<Grid item xs={12}>
							<Typography variant="subtitle1" gutterBottom>
								Phương thức thanh toán
							</Typography>
							<Controller
								name="paymentMethod"
								control={control}
								render={({ field }) => (
									<FormControl component="fieldset">
										<RadioGroup {...field} row>
											<FormControlLabel
												value="COD"
												control={<Radio />}
												label={<Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}><Payments fontSize="small" color="primary" />Thanh toán khi nhận hàng (COD)</Box>}
											/>
											<FormControlLabel
												value="MOMO"
												control={<Radio />}
												label={<Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}><PhoneAndroid fontSize="small" color="primary" />Thanh toán MoMo</Box>}
											/>
										</RadioGroup>
									</FormControl>
								)}
							/>
						</Grid>

						{/* Coupon */}
						<Grid item xs={12} sm={6}>
							<Controller
								name="couponCode"
								control={control}
								render={({ field }) => (
									<TextField
										{...field}
										label="Mã giảm giá (không bắt buộc)"
										fullWidth
										placeholder="Nhập mã giảm giá"
									/>
								)}
							/>
						</Grid>

						{/* Notes */}
						<Grid item xs={12}>
							<Controller
								name="notes"
								control={control}
								render={({ field }) => (
									<TextField
										{...field}
										label="Ghi chú"
										multiline
										rows={3}
										fullWidth
										placeholder="Ghi chú cho đơn hàng (ví dụ: Giao hàng buổi sáng)"
									/>
								)}
							/>
						</Grid>
					</Grid>

					<Divider sx={{ my: 3 }} />

					{/* Order Summary */}
					<Box sx={{ mb: 3 }}>
						<Typography variant="h6" gutterBottom>
							Tóm tắt đơn hàng
						</Typography>

						<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
							<Typography>Tạm tính ({quantity} sản phẩm):</Typography>
							<Typography>{subtotal.toLocaleString()} VND</Typography>
						</Box>

						<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
							<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
								<LocalShipping fontSize="small" />
								<Typography>Phí vận chuyển:</Typography>
							</Box>
							<Typography>{shippingFee.toLocaleString()} VND</Typography>
						</Box>

						<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
							<Typography>Thuế (10%):</Typography>
							<Typography>{taxAmount.toLocaleString()} VND</Typography>
						</Box>

						{selectedCoupon && (
							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
									<Discount fontSize="small" color="error" />
									<Typography>Giảm giá:</Typography>
								</Box>
								<Typography color="error">-{couponDiscount.toLocaleString()} VND</Typography>
							</Box>
						)}

						<Divider sx={{ my: 1 }} />

						<Box sx={{ display: "flex", justifyContent: "space-between" }}>
							<Typography variant="h6" color="primary">
								Tổng cộng:
							</Typography>
							<Typography variant="h6" color="primary">
								{total.toLocaleString()} VND
							</Typography>
						</Box>

						{/* Coupon Suggestions */}
						{console.log("🎟️ Rendering BuyNow - Coupon suggestions count:", couponSuggestions.length)}
						{couponSuggestions.length > 0 && (
							<Box sx={{ mt: 3 }}>
								<Typography
									variant="subtitle2"
									gutterBottom
									sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
								>
									<Discount fontSize="small" />
									Mã giảm giá khả dụng
								</Typography>
								{couponSuggestions.map((suggestion) => (
									<Card
										key={suggestion.coupon.code}
										sx={{
											mb: 1,
											border: selectedCoupon === suggestion.coupon.code ? 2 : 1,
											borderColor:
												selectedCoupon === suggestion.coupon.code
													? "primary.main"
													: "divider",
											opacity: suggestion.canApply ? 1 : 0.6,
										}}
									>
										<CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
											<Box
												sx={{
													display: "flex",
													justifyContent: "space-between",
													alignItems: "center",
												}}
											>
												<Box sx={{ flex: 1 }}>
													<Typography variant="body2" fontWeight="bold">
														{suggestion.coupon.code}
													</Typography>
													<Typography variant="caption" color="text.secondary">
														Giảm {suggestion.discount.toLocaleString()} VND
													</Typography>
												</Box>
												{selectedCoupon === suggestion.coupon.code ? (
													<Button
														size="small"
														onClick={removeCoupon}
														variant="outlined"
													>
														Xóa
													</Button>
												) : (
													<Button
														size="small"
														onClick={() => applyCoupon(suggestion)}
														disabled={!suggestion.canApply}
														variant="contained"
													>
														Áp dụng
													</Button>
												)}
											</Box>
											{!suggestion.canApply && (
												<Alert severity="warning" sx={{ mt: 1, py: 0 }}>
													<Typography variant="caption">
														{suggestion.reason}
													</Typography>
												</Alert>
											)}
										</CardContent>
									</Card>
								))}
							</Box>
						)}
					</Box>

					{/* Submit Button */}
					<Button
						type="submit"
						variant="contained"
						size="large"
						fullWidth
						disabled={loading}
						startIcon={loading && <CircularProgress size={20} />}
					>
						{loading ? "Đang xử lý..." : "Đặt hàng ngay"}
					</Button>
				</Box>
			</CardContent>
		</Card>
	);
};

export default BuyNowForm;
