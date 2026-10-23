import React, { useState, useEffect, useMemo, useRef } from "react";
import {
	Container,
	Typography,
	Paper,
	Grid,
	TextField,
	Button,
	Box,
	FormControl,
	FormLabel,
	RadioGroup,
	FormControlLabel,
	Radio,
	Divider,
	Card,
	CardContent,
	CircularProgress,
	Chip,
	Alert,
} from "@mui/material";
import { LocalShipping, Discount, EditLocationAlt } from "@mui/icons-material";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { debounce } from "lodash";
import Layout from "../../components/layout/Layout";
import { useCart } from "../../contexts/CartContext";
import { orderService } from "../../services/orderService";
import { shippingService, ShippingCalculation } from "../../services/shippingService";
import { couponService, CouponSuggestion } from "../../services/couponService";
import { userService } from "../../services/userService";
import toast from "react-hot-toast";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";

interface CheckoutFormData {
	name: string;
	phone: string;
	street: string;
	city: string;
	district: string;
	ward: string;
	paymentMethod: string;
}

const CheckoutPage: React.FC = () => {
	const [loading, setLoading] = useState(false);
	const [shippingInfo, setShippingInfo] = useState<ShippingCalculation | null>(null);
	const [shippingLoading, setShippingLoading] = useState(false);
	const [couponSuggestions, setCouponSuggestions] = useState<CouponSuggestion[]>([]);
	const [selectedCoupon, setSelectedCoupon] = useState<string | null>(null);
	const [couponDiscount, setCouponDiscount] = useState(0);
	const [orderPlaced, setOrderPlaced] = useState(false);
	const [cartSeen, setCartSeen] = useState(false);
	const submittingRef = useRef(false);

	const { cart, selectedItems, getSelectedTotalPrice, refreshCart } = useCart();
	const navigate = useNavigate();
	const {
		register,
		handleSubmit,
		watch,
		setValue,
		formState: { errors },
	} = useForm<CheckoutFormData>({
		defaultValues: {
			name: "",
			phone: "",
			paymentMethod: "cod",
		},
	});

	
	useEffect(() => {
		const loadDefaultAddress = async () => {
			try {
				const defaultAddress = await userService.getDefaultAddress();
				if (defaultAddress) {
					
					setValue("name", defaultAddress.recipientName);
					setValue("phone", defaultAddress.recipientPhone);
					setValue("street", defaultAddress.streetAddress);
					setValue("ward", defaultAddress.ward);
					setValue("district", defaultAddress.district);
					setValue("city", defaultAddress.city);
				}
			} catch (error) {
				console.error("Failed to load default address:", error);
			}
		};

		loadDefaultAddress();
	}, [setValue]);

	const street = watch("street");
	const district = watch("district");
	const city = watch("city");
	
	const items = useMemo(
		() => cart?.items.filter((item) => selectedItems.has(item.id)) || [],
		[cart?.items, selectedItems],
	);

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(price);
	};

	
	const calculateShipping = useMemo(
		() =>
			debounce(async (street: string, district: string, city: string) => {
				if (!street || !district || !city) {
					return;
				}

				try {
					setShippingLoading(true);
					const result = await shippingService.calculateShipping({
						address: street,
						district,
						city,
						orderTotal: getSelectedTotalPrice(),
					});
					setShippingInfo(result);
				} catch (error) {
					logApiError("Shipping calculation error:", error);
					toast.error(
						getApiErrorMessage(
							error,
							error instanceof Error && error.message
								? error.message
								: "Không thể tính phí vận chuyển",
						),
					);
				} finally {
					setShippingLoading(false);
				}
			}, 1500),
		[getSelectedTotalPrice],
	);

	
	useEffect(() => {
		const loadCouponSuggestions = async () => {
			try {
				const selectedCartItems = items; 
				if (selectedCartItems.length === 0) {
					return;
				}

				const orderData = {
					orderTotal: getSelectedTotalPrice(),
					items: selectedCartItems.map((item) => ({
						productId: item.product.id,
						categoryId: item.product.category.id,
						brandId: item.product.brand.id,
						quantity: item.quantity,
						price: parseFloat(item.price),
					})),
				};

				const suggestions = await couponService.getSuggestedCoupons(orderData);
				setCouponSuggestions(suggestions);
			} catch (error) {
				console.error("❌ Failed to load coupon suggestions:", error);
			}
		};

		loadCouponSuggestions();
	}, [cart, selectedItems, getSelectedTotalPrice, items]);
	useEffect(() => {
		if (street && district && city) {
			calculateShipping(street, district, city);
		}
	}, [street, district, city, calculateShipping]);

	
	const applyCoupon = (suggestion: CouponSuggestion) => {
		if (!suggestion.canApply) {
			toast.error(suggestion.reason || "Không thể áp dụng coupon này");
			return;
		}
		setSelectedCoupon(suggestion.coupon.code);
		setCouponDiscount(suggestion.discount);
		toast.success(`Đã áp dụng mã ${suggestion.coupon.code}`);
	};

	
	const removeCoupon = () => {
		setSelectedCoupon(null);
		setCouponDiscount(0);
		toast.success("Đã xóa mã giảm giá");
	};

	
	const getFinalTotal = () => {
		const subtotal = getSelectedTotalPrice();
		const shipping = shippingInfo?.shippingFee || 0;
		return subtotal + shipping - couponDiscount;
	};

	const onSubmit = async (data: CheckoutFormData) => {
		// Chống gửi trùng (B2): khoá đồng bộ ngay khi vào hàm, trước mọi await,
		// nên cú click thứ hai / phím Enter lặp lại bị bỏ qua dù React chưa render
		// lại trạng thái disabled của nút.
		if (submittingRef.current) {
			return;
		}
		submittingRef.current = true;
		try {
			setLoading(true);

			const orderData: any = {
				cartItemIds: items.map((item) => item.id),
				shippingAddress: data.street,
				shippingWard: data.ward,
				shippingDistrict: data.district,
				shippingCity: data.city,
				shippingPhone: data.phone,
				customerName: data.name,
				paymentMethod: (data.paymentMethod || "cod").toUpperCase() as "COD" | "MOMO",
			};

			
			if (selectedCoupon) {
				orderData.couponCode = selectedCoupon;
			}

			const result = await orderService.createOrderFromSelectedItems(orderData);

			// G-F4/B7: KHÔNG clearCart() ở đây — lệnh đó gọi DELETE /cart/clear,
			// xoá TOÀN BỘ giỏ server kể cả món user không mua. BE đã tự gỡ đúng
			// các món đã đặt khi tạo đơn, nên chỉ cần nạp lại giỏ để đồng bộ.
			// setOrderPlaced(true) chặn guard "chưa chọn món" đá ngược về /cart
			// trong lúc trạng thái giỏ đang được làm mới.
			setOrderPlaced(true);
			await refreshCart();

			if (result.paymentUrl) {
				
				window.location.href = result.paymentUrl;
			} else {
				toast.success("Đặt hàng thành công!");
				navigate("/orders");
			}
		} catch (error: any) {
			logApiError("Checkout error:", error);
			toast.error(getApiErrorMessage(error, "Có lỗi xảy ra khi đặt hàng"));
		} finally {
			submittingRef.current = false;
			setLoading(false);
		}
	};

	
	useEffect(() => {
		if (cart !== null) {
			setCartSeen(true);
		}
	}, [cart]);
	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Typography variant="h4" component="h1" gutterBottom>
					Thanh toán
				</Typography>

				{!cartSeen ? (
					<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
						<CircularProgress />
					</Box>
				) : items.length === 0 && !orderPlaced ? (
					<Alert severity="info" sx={{ mt: 2 }}>
						<Typography variant="subtitle1" gutterBottom>
							Bạn chưa chọn sản phẩm nào để thanh toán
						</Typography>
						<Typography variant="body2" sx={{ mb: 2 }}>
							Trang thanh toán chỉ gồm các sản phẩm bạn đã tích chọn trong giỏ
							hàng. Hãy quay lại giỏ hàng, chọn ít nhất một sản phẩm rồi bấm
							&quot;Mua hàng&quot; để tiếp tục.
						</Typography>
						<Button variant="contained" onClick={() => navigate("/cart")}>
							Về giỏ hàng
						</Button>
					</Alert>
				) : (
				<Grid container spacing={3}>
					<Grid item xs={12} md={8}>
						<Paper sx={{ p: 3 }}>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									mb: 2,
								}}
							>
								<Typography variant="h6">Thông tin giao hàng</Typography>
								<Button
									variant="outlined"
									size="small"
									startIcon={<EditLocationAlt />}
									onClick={() => navigate("/addresses")}
								>
									Đổi địa chỉ
								</Button>
							</Box>{" "}
							<Box component="form" onSubmit={handleSubmit(onSubmit)}>
								<Grid container spacing={2}>
									<Grid item xs={12} sm={6}>
										<TextField
											{...register("name", { required: "Họ tên là bắt buộc" })}
											fullWidth
											label="Họ và tên"
											error={!!errors.name}
											helperText={errors.name?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={6}>
										<TextField
											{...register("phone", { required: "Số điện thoại là bắt buộc" })}
											fullWidth
											label="Số điện thoại"
											error={!!errors.phone}
											helperText={errors.phone?.message}
										/>
									</Grid>
									<Grid item xs={12}>
										<TextField
											{...register("street", { required: "Địa chỉ là bắt buộc" })}
											fullWidth
											label="Địa chỉ cụ thể"
											error={!!errors.street}
											helperText={errors.street?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={4}>
										<TextField
											{...register("city", { required: "Thành phố là bắt buộc" })}
											fullWidth
											label="Thành phố"
											error={!!errors.city}
											helperText={errors.city?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={4}>
										<TextField
											{...register("district", { required: "Quận/huyện là bắt buộc" })}
											fullWidth
											label="Quận/Huyện"
											error={!!errors.district}
											helperText={errors.district?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={4}>
										<TextField
											{...register("ward", { required: "Phường/xã là bắt buộc" })}
											fullWidth
											label="Phường/Xã"
											error={!!errors.ward}
											helperText={errors.ward?.message}
										/>
									</Grid>
								</Grid>
								<Divider sx={{ my: 3 }} />
								<FormControl component="fieldset">
									<FormLabel component="legend">Phương thức thanh toán</FormLabel>
									<RadioGroup defaultValue="cod">
										<FormControlLabel
											{...register("paymentMethod")}
											value="cod"
											control={<Radio />}
											label="Thanh toán khi nhận hàng (COD)"
										/>
										<FormControlLabel
											{...register("paymentMethod")}
											value="momo"
											control={<Radio />}
											label="Ví điện tử MoMo"
										/>
										<FormControlLabel
											{...register("paymentMethod")}
											value="bank"
											control={<Radio />}
											label="Chuyển khoản ngân hàng"
											disabled
										/>
									</RadioGroup>
								</FormControl>{" "}
								<Box sx={{ mt: 3 }}>
									<Button type="submit" variant="contained" size="large" disabled={loading}>
										{loading ? "Đang xử lý..." : "Đặt hàng"}
									</Button>
								</Box>
							</Box>
						</Paper>
					</Grid>

					<Grid item xs={12} md={4}>
						<Paper sx={{ p: 3 }}>
							<Typography variant="h6" gutterBottom>
								Đơn hàng của bạn
							</Typography>
							{items.map((item) => (
								<Card key={item.id} sx={{ mb: 2 }}>
									<CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
										<Typography variant="body2" gutterBottom>
											{item.product.name}
										</Typography>
										<Box sx={{ display: "flex", justifyContent: "space-between" }}>
											<Typography variant="body2" color="text.secondary">
												{item.quantity} x {formatPrice(parseFloat(item.price))}
											</Typography>
											<Typography variant="body2" fontWeight={500}>
												{formatPrice(parseFloat(item.totalPrice))}
											</Typography>
										</Box>
									</CardContent>
								</Card>
							))}{" "}
							<Divider sx={{ my: 2 }} />
							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Typography>Tạm tính:</Typography>
								<Typography>{formatPrice(getSelectedTotalPrice())}</Typography>
							</Box>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: 1,
									alignItems: "center",
								}}
							>
								<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
									<LocalShipping fontSize="small" />
									<Typography>Phí vận chuyển:</Typography>
								</Box>
								{shippingLoading ? (
									<CircularProgress size={20} />
								) : shippingInfo ? (
									<Box sx={{ textAlign: "right" }}>
										<Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
											{shippingInfo.freeShipping ? (
												<Chip label="Miễn phí" color="success" size="small" />
											) : (
												<Typography>{formatPrice(shippingInfo.shippingFee)}</Typography>
											)}
										</Box>
										<Typography variant="caption" color="text.secondary">
											~{shippingInfo.distance.toFixed(1)}km,{" "}
											{shippingInfo.estimatedTime} phút
										</Typography>
									</Box>
								) : (
									<Typography color="text.secondary">
										{street && district && city
											? "Sẽ được tính khi đặt đơn"
											: "Nhập địa chỉ để tính"}
									</Typography>
								)}
							</Box>
							{selectedCoupon && (
								<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
									<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
										<Discount fontSize="small" color="error" />
										<Typography>Giảm giá:</Typography>
									</Box>
									<Typography color="error">-{formatPrice(couponDiscount)}</Typography>
								</Box>
							)}
							<Divider sx={{ my: 2 }} />
							<Box sx={{ display: "flex", justifyContent: "space-between" }}>
								<Typography variant="h6">{shippingInfo ? "Tổng cộng:" : "Tổng tạm tính:"}</Typography>
								<Typography variant="h6" color="primary">
									{formatPrice(getFinalTotal())}
								</Typography>
							</Box>
							{!shippingInfo && (
								<Typography
									variant="caption"
									color="text.secondary"
									sx={{ display: "block", mt: 0.5 }}
								>
									Chưa gồm phí vận chuyển — phí ship sẽ được tính khi đặt đơn.
								</Typography>
							)}
							{couponSuggestions.length > 0 && (
								<>
									<Divider sx={{ my: 2 }} />
									<Box>
										<Typography
											variant="subtitle2"
											gutterBottom
											sx={{ display: "flex", alignItems: "center", gap: 1 }}
										>
											<Discount fontSize="small" />
											Mã giảm giá khả dụng
										</Typography>
										{couponSuggestions.slice(0, 3).map((suggestion) => (
											<Card
												key={suggestion.coupon.code}
												sx={{
													mb: 1,
													border:
														selectedCoupon === suggestion.coupon.code ? 2 : 1,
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
															<Typography
																variant="body2"
																fontWeight="bold"
															>
																{suggestion.coupon.code}
															</Typography>
															<Typography
																variant="caption"
																color="text.secondary"
															>
																Giảm {formatPrice(suggestion.discount)}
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
								</>
							)}
						</Paper>
					</Grid>
				</Grid>
				)}
			</Container>
		</Layout>
	);
};

export default CheckoutPage;
