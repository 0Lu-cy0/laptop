import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Container, Typography, Alert, CircularProgress } from "@mui/material";
import BuyNowForm from "../../components/user/BuyNowForm";
import { laptopService } from "../../services/laptopService";

interface Product {
	id: string;
	name: string;
	price: number;
	images?: string[];
	thumbnailImage?: string;
	categoryId?: string;
	brandId?: string;
}

const BuyNowPage: React.FC = () => {
	const { productId } = useParams<{ productId: string }>();
	const [product, setProduct] = useState<Product | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const fetchProduct = async () => {
			try {
				if (!productId) {
					setError("Không tìm thấy sản phẩm");
					return;
				}

				// Fetch product details using laptopService
				const laptop = await laptopService.getLaptopById(productId);
				setProduct({
					id: laptop.id,
					name: laptop.name,
					price: parseFloat(laptop.price),
					thumbnailImage: laptop.thumbnailImage,
					categoryId: laptop.category?.id,
					brandId: laptop.brand?.id,
				});
			} catch (error) {
				console.error("Error fetching product:", error);
				setError("Có lỗi xảy ra khi tải sản phẩm");
			} finally {
				setLoading(false);
			}
		};

		fetchProduct();
	}, [productId]);

	if (loading) {
		return (
			<Container maxWidth="sm" sx={{ mt: 4, textAlign: "center" }}>
				<CircularProgress />
				<Typography sx={{ mt: 2 }}>Đang tải thông tin sản phẩm...</Typography>
			</Container>
		);
	}

	if (error || !product) {
		return (
			<Container maxWidth="sm" sx={{ mt: 4 }}>
				<Alert severity="error">{error}</Alert>
			</Container>
		);
	}

	return (
		<Container maxWidth="md" sx={{ py: 4 }}>
			<BuyNowForm
				productId={product.id}
				productName={product.name}
				productPrice={product.price}
				productImage={product.thumbnailImage || product.images?.[0]}
				categoryId={product.categoryId}
				brandId={product.brandId}
			/>
		</Container>
	);
};

export default BuyNowPage;
