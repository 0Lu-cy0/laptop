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
	List,
	ListItem,
	ListItemText,
	ListItemAvatar,
	Avatar,
} from "@mui/material";
import { Payments, PhoneAndroid } from "@mui/icons-material";
import { useForm, Controller } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { CartItem } from "../../services/cartService";
import { userService, UserAddress } from "../../services/userService";

interface BuyNowCartFormProps {
	cartItems: CartItem[];
	totalPrice: number;
	discountAmount?: number;
	discountCode?: string;
	onSuccess?: () => void;
}

interface OrderFormData {
	paymentMethod: "MOMO" | "COD";
	notes: string;
	couponCode: string;
}

const BuyNowCartForm: React.FC<BuyNowCartFormProps> = ({
	cartItems,
	totalPrice,
	discountAmount = 0,
	discountCode = "",
	onSuccess,
}) => {
	const [loading, setLoading] = useState(false);
	const [orderResult, setOrderResult] = useState<any>(null);
	const [defaultAddress, setDefaultAddress] = useState<UserAddress | null>(null);
	const [checkingAddress, setCheckingAddress] = useState(true);
	const navigate = useNavigate();

	// Check for default address on mount
	useEffect(() => {
		const checkDefaultAddress = async () => {
			try {
				const address = await userService.getDefaultAddress();
				if (!address) {
					toast.error("Bạn chưa có địa chỉ mặc định. Vui lòng thêm địa chỉ trước!");
					// Redirect to profile/addresses page after 2s
					setTimeout(() => {
						navigate("/profile", { state: { tab: "addresses", returnTo: "/buy-now-cart" } });
					}, 2000);
				} else {
					setDefaultAddress(address);
				}
			} catch (error) {
				console.error("Failed to get default address:", error);
				toast.error("Không thể kiểm tra địa chỉ");
			} finally {
				setCheckingAddress(false);
			}
		};

		checkDefaultAddress();
	}, [navigate]);

	const {
		control,
		handleSubmit,
		formState: { errors },
	} = useForm<OrderFormData>({
		defaultValues: {
			paymentMethod: "COD",
			notes: "",
			couponCode: discountCode,
		},
	});

	const shippingFee = 50000;
	const taxRate = 0.1; // 10%
	const subtotal = totalPrice - discountAmount;
	const taxAmount = Math.round(subtotal * taxRate);
	const finalTotal = subtotal + shippingFee + taxAmount;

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

			if (!defaultAddress) {
				toast.error("Không tìm thấy địa chỉ mặc định");
				return;
			}

			// Tạo order từ cartItemIds (dùng API /orders/from-selected-items)
			const orderData = {
				cartItemIds: cartItems.map((item) => item.id),
				shippingAddress: defaultAddress.streetAddress,
				shippingWard: defaultAddress.ward,
				shippingDistrict: defaultAddress.district,
				shippingCity: defaultAddress.city,
				shippingPhone: defaultAddress.recipientPhone,
				customerName: defaultAddress.recipientName,
				paymentMethod: data.paymentMethod,
				notes: data.notes,
				...(data.couponCode && { couponCode: data.couponCode }),
			};

			console.log("📦 Sending cart order data:", orderData);

			// Import orderService nếu chưa có
			const { orderService } = await import("../../services/orderService");
			const result = await orderService.createOrderFromSelectedItems(orderData);

			console.log("✅ Cart order result:", result);

			setOrderResult({
				success: true,
				message: "Đặt hàng thành công!",
				data: {
					order: result.order,
					paymentMethod: data.paymentMethod,
					paymentUrl: result.paymentUrl || null,
				},
			});

			// Nếu là MOMO và có paymentUrl thì redirect
			if (data.paymentMethod === "MOMO" && result.paymentUrl) {
				toast.success("Đang chuyển đến trang thanh toán MOMO...");
				setTimeout(() => {
					window.location.href = result.paymentUrl!;
				}, 1000);
			} else {
				// COD
				toast.success("Đặt hàng thành công!");
				setTimeout(() => {
					navigate("/orders");
				}, 1500);
			}
		} catch (error: any) {
			console.error("Cart order error:", error);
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
							<strong>Số sản phẩm:</strong> {cartItems.length} sản phẩm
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

	// Show loading while checking address
	if (checkingAddress) {
		return (
			<Card sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
				<CardContent sx={{ textAlign: "center", py: 4 }}>
					<CircularProgress />
					<Typography sx={{ mt: 2 }}>Đang kiểm tra địa chỉ giao hàng...</Typography>
				</CardContent>
			</Card>
		);
	}

	// If no default address, show error (will redirect automatically)
	if (!defaultAddress) {
		return (
			<Card sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
				<CardContent>
					<Alert severity="error">
						Bạn chưa có địa chỉ mặc định. Đang chuyển hướng đến trang quản lý địa chỉ...
					</Alert>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
			<CardContent>
				<Typography variant="h5" gutterBottom>
					Mua ngay từ giỏ hàng
				</Typography>

				{/* Cart Items Summary */}
				<Box sx={{ mb: 3 }}>
					<Typography variant="h6" gutterBottom>
						Sản phẩm đã chọn ({cartItems.length})
					</Typography>
					<List>
						{cartItems.slice(0, 3).map((item, index) => (
							<ListItem key={item.id} sx={{ px: 0 }}>
								<ListItemAvatar>
									<Avatar
										src={item.laptop.thumbnailImage || undefined}
										alt={item.laptop.name}
									/>
								</ListItemAvatar>
								<ListItemText
									primary={item.laptop.name}
									secondary={`Số lượng: ${item.quantity} - ${parseFloat(
										item.laptop.price,
									).toLocaleString()} VND`}
								/>
							</ListItem>
						))}
						{cartItems.length > 3 && (
							<ListItem sx={{ px: 0 }}>
								<ListItemText
									primary={`Và ${cartItems.length - 3} sản phẩm khác...`}
									sx={{ fontStyle: "italic" }}
								/>
							</ListItem>
						)}
					</List>
				</Box>

				{/* Shipping Address */}
				<Box sx={{ mb: 3, p: 2, bgcolor: "background.default", borderRadius: 1 }}>
					<Typography variant="h6" gutterBottom>
						Địa chỉ giao hàng
					</Typography>
					<Typography variant="body2">
						<strong>{defaultAddress.recipientName}</strong>
					</Typography>
					<Typography variant="body2">{defaultAddress.recipientPhone}</Typography>
					<Typography variant="body2">
						{defaultAddress.streetAddress}, {defaultAddress.ward}, {defaultAddress.district},{" "}
						{defaultAddress.city}
					</Typography>
					<Button
						size="small"
						variant="text"
						onClick={() => navigate("/profile", { state: { tab: "addresses" } })}
						sx={{ mt: 1 }}
					>
						Thay đổi địa chỉ
					</Button>
				</Box>

				<Box component="form" onSubmit={handleSubmit(onSubmit)}>
					<Grid container spacing={3}>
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
							<Typography>Tạm tính ({cartItems.length} sản phẩm):</Typography>
							<Typography>{totalPrice.toLocaleString()} VND</Typography>
						</Box>

						{discountAmount > 0 && (
							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Typography>Giảm giá:</Typography>
								<Typography color="error">-{discountAmount.toLocaleString()} VND</Typography>
							</Box>
						)}

						<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
							<Typography>Phí vận chuyển:</Typography>
							<Typography>{shippingFee.toLocaleString()} VND</Typography>
						</Box>

						<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
							<Typography>Thuế (10%):</Typography>
							<Typography>{taxAmount.toLocaleString()} VND</Typography>
						</Box>

						<Divider sx={{ my: 1 }} />

						<Box sx={{ display: "flex", justifyContent: "space-between" }}>
							<Typography variant="h6" color="primary">
								Tổng cộng:
							</Typography>
							<Typography variant="h6" color="primary">
								{finalTotal.toLocaleString()} VND
							</Typography>
						</Box>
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

export default BuyNowCartForm;
