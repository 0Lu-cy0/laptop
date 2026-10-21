import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Container, Typography, Alert } from "@mui/material";
import Layout from "../../components/layout/Layout";
import BuyNowCartForm from "../../components/user/BuyNowCartForm";
import { CartItem } from "../../services/cartService";

interface LocationState {
	selectedItems: CartItem[];
	originalPrice: number;
	totalPrice: number;
	discountCode?: string;
	discountAmount?: number;
}

const BuyNowCartPage: React.FC = () => {
	const location = useLocation();
	const navigate = useNavigate();
	const state = location.state as LocationState;

	if (!state || !state.selectedItems || state.selectedItems.length === 0) {
		return (
			<Layout>
				<Container maxWidth="sm" sx={{ mt: 4 }}>
					<Alert severity="error">Không có sản phẩm nào được chọn để mua ngay.</Alert>
				</Container>
			</Layout>
		);
	}

	const handleSuccess = () => {
		// Sau khi đặt hàng thành công, có thể chuyển về trang chủ hoặc đơn hàng
		navigate("/orders");
	};

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Typography variant="h4" component="h1" gutterBottom align="center">
					Mua ngay từ giỏ hàng
				</Typography>

				<BuyNowCartForm
					cartItems={state.selectedItems}
					totalPrice={state.totalPrice}
					discountAmount={state.discountAmount}
					discountCode={state.discountCode}
					onSuccess={handleSuccess}
				/>
			</Container>
		</Layout>
	);
};

export default BuyNowCartPage;
