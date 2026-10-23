import React, { useState, useEffect } from "react";
import {
	Container,
	Typography,
	Grid,
	Card,
	CardContent,
	Button,
	Box,
	IconButton,
	Divider,
	Paper,
	Alert,
	Checkbox,
	FormControlLabel,
	TextField,
} from "@mui/material";
import { Add, Remove, Delete, ShoppingCartOutlined, DeleteSweep, RocketLaunch } from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import { useCart } from "../../contexts/CartContext";
import { useNavigate } from "react-router-dom";

const CartPage: React.FC = () => {
	
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "smooth" });
	}, []);

	const {
		cart,
		selectedItems,
		updateQuantity,
		removeFromCart,
		clearCart,
		getSelectedTotalPrice,
		getSelectedTotalItems,
		toggleSelectItem,
		selectAllItems,
		unselectAllItems,
	} = useCart();
	const navigate = useNavigate();

	
	const [discountCode, setDiscountCode] = useState("");
	const [discount, setDiscount] = useState(0);
	const [discountMessage, setDiscountMessage] = useState("");
	const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);

	const formatPrice = (price: string | number) => {
		const numPrice = typeof price === "string" ? parseFloat(price) : price;
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(numPrice);
	};

	
	const applyDiscountCode = async () => {
		if (!discountCode.trim()) {
			setDiscountMessage("Vui lòng nhập mã giảm giá");
			return;
		}

		setIsApplyingDiscount(true);

		
		setTimeout(() => {
			
			const discountCodes = {
				WELCOME10: 10, 
				SAVE50K: 50000, 
				NEWUSER: 15, 
			};

			const code = discountCode.toUpperCase();
			if (code in discountCodes) {
				const discountValue = discountCodes[code as keyof typeof discountCodes];
				setDiscount(discountValue);

				if (discountValue < 100) {
					setDiscountMessage(`Áp dụng thành công! Giảm ${discountValue}%`);
				} else {
					setDiscountMessage(`Áp dụng thành công! Giảm ${formatPrice(discountValue)}`);
				}
			} else {
				setDiscount(0);
				setDiscountMessage("Mã giảm giá không hợp lệ hoặc đã hết hạn");
			}
			setIsApplyingDiscount(false);
		}, 1000);
	};

	
	const calculateFinalPrice = () => {
		const originalPrice = getSelectedTotalPrice();
		if (discount === 0) return originalPrice;

		if (discount < 100) {
			
			return originalPrice - (originalPrice * discount) / 100;
		} else {
			
			return Math.max(0, originalPrice - discount);
		}
	};

	// D8: khớp logic BE — miễn phí ship khi tổng tiền hàng >= ngưỡng
	// FREE_SHIPPING_THRESHOLD (5.000.000₫); dưới ngưỡng, phí ship được tính
	// theo khoảng cách tới địa chỉ giao hàng ở bước thanh toán, nên ở giỏ
	// chỉ được hiển thị tạm tính chứ không ghi cứng "Miễn phí" như trước.
	const FREE_SHIPPING_THRESHOLD = 5000000;
	const selectedSubtotal = getSelectedTotalPrice();
	const isFreeShipping = selectedSubtotal >= FREE_SHIPPING_THRESHOLD;

	if (!cart || cart.items.length === 0) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 4 }}>
					<Paper sx={{ p: 8, textAlign: "center" }}>
						<ShoppingCartOutlined sx={{ fontSize: 80, color: "text.secondary", mb: 2 }} />
						<Typography variant="h5" gutterBottom>
							Giỏ hàng trống
						</Typography>
						<Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
							Bạn chưa thêm sản phẩm nào vào giỏ hàng
						</Typography>
						<Button variant="contained" onClick={() => navigate("/")}>
							Tiếp tục mua sắm
						</Button>
					</Paper>
				</Container>
			</Layout>
		);
	}

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Typography variant="h4" component="h1" gutterBottom>
					Giỏ hàng ({cart.items.length} sản phẩm)
				</Typography>

				<Box sx={{ mb: 3, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
					<FormControlLabel
						control={
							<Checkbox
								checked={
									cart.items.length > 0 &&
									cart.items.every((item) => selectedItems.has(item.id))
								}
								indeterminate={
									cart.items.some((item) => selectedItems.has(item.id)) &&
									!cart.items.every((item) => selectedItems.has(item.id))
								}
								onChange={(e) => {
									if (e.target.checked) {
										selectAllItems();
									} else {
										unselectAllItems();
									}
								}}
							/>
						}
						label="Chọn tất cả"
					/>
					<Button
						variant="outlined"
						color="error"
						startIcon={<DeleteSweep />}
						onClick={() => {
							if (window.confirm("Bạn có chắc muốn xóa toàn bộ giỏ hàng?")) {
								clearCart();
							}
						}}
					>
						Xóa toàn bộ
					</Button>
				</Box>

				<Grid container spacing={3}>
					<Grid item xs={12} md={8}>
						{cart.items.map((item) => (
							<Card
								key={item.id}
								sx={{
									mb: 2,
									border: selectedItems.has(item.id) ? 2 : 1,
									borderColor: selectedItems.has(item.id) ? "primary.main" : "divider",
								}}
							>
								<CardContent>
									<Grid container spacing={2} alignItems="center">
										<Grid item xs={1}>
											<Checkbox
												checked={selectedItems.has(item.id)}
												onChange={() => toggleSelectItem(item.id)}
												color="primary"
											/>
										</Grid>
										<Grid item xs={11} sm={3}>
											<img
												src={
													item.product.thumbnailImage ||
													"/images/laptop-placeholder.jpg"
												}
												alt={item.product.name}
												style={{
													width: "100%",
													height: 120,
													objectFit: "cover",
													borderRadius: "var(--radius-md)",
												}}
											/>
										</Grid>
										<Grid item xs={11} sm={4}>
											<Typography variant="h6" gutterBottom>
												{item.product.name}
											</Typography>
											<Typography variant="body2" color="text.secondary" gutterBottom>
												{item.product.brand.name} | {item.product.sku}
											</Typography>
											<Typography variant="h6" color="primary">
												{formatPrice(item.price)}
											</Typography>
										</Grid>
										<Grid item xs={12} sm={3}>
											<Box
												sx={{
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													gap: 1,
												}}
											>
												<IconButton
													size="small"
													onClick={() =>
														updateQuantity(item.id, item.quantity - 1)
													}
												>
													<Remove />
												</IconButton>
												<Typography
													sx={{ px: 2, minWidth: 40, textAlign: "center" }}
												>
													{item.quantity}
												</Typography>
												<IconButton
													size="small"
													onClick={() =>
														updateQuantity(item.id, item.quantity + 1)
													}
												>
													<Add />
												</IconButton>
											</Box>
											<Typography variant="body2" sx={{ textAlign: "center", mt: 1 }}>
												Tổng: {formatPrice(item.totalPrice)}
											</Typography>
										</Grid>
										<Grid item xs={12} sm={1}>
											<IconButton
												color="error"
												onClick={() => removeFromCart(item.id)}
											>
												<Delete />
											</IconButton>
										</Grid>
									</Grid>
								</CardContent>
							</Card>
						))}

						<Box sx={{ display: "flex", justifyContent: "space-between", mt: 2 }}>
							<Button variant="outlined" onClick={() => navigate("/")}>
								Tiếp tục mua sắm
							</Button>
						</Box>
					</Grid>

					<Grid item xs={12} md={4}>
						<Paper sx={{ p: 3, position: "sticky", top: 20 }}>
							<Typography variant="h6" gutterBottom>
								Tóm tắt đơn hàng ({getSelectedTotalItems()} sản phẩm được chọn)
							</Typography>
							<Divider sx={{ mb: 2 }} />

							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Typography>Sản phẩm đã chọn:</Typography>
								<Typography>{formatPrice(getSelectedTotalPrice())}</Typography>
							</Box>

							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Typography>Phí vận chuyển:</Typography>
								<Typography sx={{ textAlign: "right" }}>
									{getSelectedTotalItems() === 0
										? "—"
										: isFreeShipping
											? "Miễn phí"
											: "Tính theo địa chỉ ở bước thanh toán"}
								</Typography>
							</Box>

							<Box sx={{ my: 2 }}>
								<Typography variant="subtitle2" sx={{ mb: 1 }}>
									Mã giảm giá
								</Typography>
								<Box sx={{ display: "flex", gap: 1 }}>
									<TextField
										size="small"
										placeholder="Nhập mã giảm giá"
										value={discountCode}
										onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
										onKeyPress={(e) => {
											if (e.key === "Enter") {
												applyDiscountCode();
											}
										}}
										sx={{ flex: 1 }}
									/>
									<Button
										variant="outlined"
										size="small"
										onClick={applyDiscountCode}
										disabled={isApplyingDiscount || !discountCode.trim()}
									>
										{isApplyingDiscount ? "Đang áp dụng..." : "Áp dụng"}
									</Button>
								</Box>
								{discountMessage && (
									<Typography
										variant="caption"
										sx={{
											mt: 0.5,
											display: "block",
											color: discount > 0 ? "success.main" : "error.main",
										}}
									>
										{discountMessage}
									</Typography>
								)}
							</Box>

							{discount > 0 && (
								<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
									<Typography>Giảm giá:</Typography>
									<Typography color="success.main">
										-
										{discount < 100
											? `${discount}% (${formatPrice(
													(getSelectedTotalPrice() * discount) / 100,
											  )})`
											: formatPrice(discount)}
									</Typography>
								</Box>
							)}

							<Divider sx={{ my: 2 }} />

							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: isFreeShipping ? 3 : 1,
								}}
							>
								<Typography variant="h6">
									{isFreeShipping ? "Tổng thanh toán:" : "Tổng tạm tính:"}
								</Typography>
								<Typography variant="h6" color="primary">
									{formatPrice(calculateFinalPrice())}
								</Typography>
							</Box>

							{!isFreeShipping && getSelectedTotalItems() > 0 && (
								<Typography
									variant="caption"
									color="text.secondary"
									sx={{ display: "block", mb: 3 }}
								>
									Chưa gồm phí vận chuyển — phí ship được tính theo địa chỉ
									giao hàng ở bước thanh toán.
								</Typography>
							)}

							{getSelectedTotalItems() === 0 ? (
								<Alert severity="warning" sx={{ mb: 2 }}>
									Vui lòng chọn ít nhất 1 sản phẩm để thanh toán
								</Alert>
							) : isFreeShipping ? (
								<Alert severity="success" sx={{ mb: 2 }}>
									Đơn hàng của bạn được miễn phí giao hàng
								</Alert>
							) : (
								<Alert severity="info" sx={{ mb: 2 }}>
									Miễn phí giao hàng cho đơn hàng từ 5 triệu VND — còn thiếu{" "}
									{formatPrice(FREE_SHIPPING_THRESHOLD - selectedSubtotal)}
								</Alert>
							)}

							<Button
								variant="contained"
								fullWidth
								size="large"
								disabled={getSelectedTotalItems() === 0}
								onClick={() => {
									if (getSelectedTotalItems() > 0) {
										
										navigate("/checkout", {
											state: {
												selectedItems: cart.items.filter((item) =>
													selectedItems.has(item.id),
												),
												originalPrice: getSelectedTotalPrice(),
												totalPrice: calculateFinalPrice(),
												discountCode: discount > 0 ? discountCode : "",
												discountAmount:
													discount > 0
														? getSelectedTotalPrice() - calculateFinalPrice()
														: 0,
											},
										});
									}
								}}
								sx={{ mb: 2 }}
							>
								Mua hàng ({getSelectedTotalItems()} sản phẩm)
							</Button>

							<Button
								variant="outlined"
								fullWidth
								size="large"
								startIcon={<RocketLaunch />}
								disabled={getSelectedTotalItems() === 0}
								onClick={() => {
									if (getSelectedTotalItems() > 0) {
										
										navigate("/checkout");
									}
								}}
							>
								Mua ngay ({getSelectedTotalItems()} sản phẩm)
							</Button>
						</Paper>
					</Grid>
				</Grid>
			</Container>
		</Layout>
	);
};

export default CartPage;
