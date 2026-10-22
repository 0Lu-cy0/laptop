import React from "react";
import { Container, Typography, Paper, Box, CircularProgress } from "@mui/material";
import { Favorite as FavoriteIcon } from "@mui/icons-material";
import { Row, Col } from "antd";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import LaptopCard from "../../components/user/LaptopCard";
import { EmptyState } from "../../components/ui/EmptyState";
import { useWishlist } from "../../contexts/WishlistContext";
import { tokens } from "../../theme/tokens";

const WishlistPage: React.FC = () => {
	const { items, count, loading } = useWishlist();
	const navigate = useNavigate();

	const products = items.filter((item) => item.product);

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Paper
					elevation={0}
					sx={{
						background: tokens.gradients.primary,
						borderRadius: 3,
						p: 4,
						mb: 4,
						color: "common.white",
					}}
				>
					<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
						<Box>
							<Typography
								variant="h4"
								component="h1"
								sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 2, mb: 1 }}
							>
								<FavoriteIcon sx={{ fontSize: 40 }} />
								Sản phẩm yêu thích
							</Typography>
							<Typography variant="body1" sx={{ opacity: 0.9 }}>
								Danh sách sản phẩm bạn đã lưu để xem lại và mua sắm sau
							</Typography>
						</Box>
						{count > 0 && (
							<Box
								sx={{
									bgcolor: "rgba(255,255,255,0.2)",
									backdropFilter: "blur(10px)",
									borderRadius: 2,
									px: 3,
									py: 2,
									textAlign: "center",
								}}
							>
								<Typography variant="h3" sx={{ fontWeight: 700 }}>
									{count}
								</Typography>
								<Typography variant="body2">Sản phẩm</Typography>
							</Box>
						)}
					</Box>
				</Paper>

				{loading ? (
					<Paper
						elevation={0}
						sx={{
							p: 8,
							textAlign: "center",
							borderRadius: 3,
							border: `2px dashed ${tokens.colors.divider}`,
						}}
					>
						<CircularProgress sx={{ mb: 2 }} />
						<Typography variant="h6" color="text.secondary">
							Đang tải sản phẩm yêu thích...
						</Typography>
					</Paper>
				) : products.length === 0 ? (
					<EmptyState
						icon="❤️"
						title="Chưa có sản phẩm yêu thích"
						description="Nhấn vào biểu tượng trái tim trên sản phẩm để lưu vào danh sách yêu thích của bạn"
						actionLabel="Tiếp tục mua sắm"
						onAction={() => navigate("/products")}
					/>
				) : (
					<Row gutter={[24, 24]}>
						{products.map((item) => (
							<Col xs={24} sm={12} lg={8} xl={6} key={item.id}>
								<LaptopCard laptop={item.product} />
							</Col>
						))}
					</Row>
				)}
			</Container>
		</Layout>
	);
};

export default WishlistPage;
