import React, { useState, useEffect } from "react";
import {
	Box,
	Container,
	Typography,
	Card,
	CardContent,
	Grid,
	Rating,
	Avatar,
	Chip,
	Button,
	LinearProgress,
	Stack,
	Divider,
	IconButton,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	ImageList,
	ImageListItem,
	Alert,
	Tabs,
	Tab,
	Paper,
	CircularProgress,
} from "@mui/material";
import { ThumbUp, ThumbDown, Verified, Edit, Delete, Add, StarRate, FilterList } from "@mui/icons-material";
import reviewService, { Review, ReviewStats, ProductToReview } from "../../services/reviewService";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const MyReviewsPage: React.FC = () => {
	const navigate = useNavigate();
	const [myReviews, setMyReviews] = useState<Review[]>([]);
	const [productsToReview, setProductsToReview] = useState<ProductToReview[]>([]);
	const [loading, setLoading] = useState(true);
	const [currentTab, setCurrentTab] = useState(0); // 0: My Reviews, 1: Products to Review
	const [page, setPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);

	// Edit dialog
	const [editDialogOpen, setEditDialogOpen] = useState(false);
	const [editingReview, setEditingReview] = useState<Review | null>(null);
	const [editData, setEditData] = useState({
		rating: 5,
		title: "",
		comment: "",
		pros: [] as string[],
		cons: [] as string[],
	});

	// Create review dialog
	const [createDialogOpen, setCreateDialogOpen] = useState(false);
	const [selectedProduct, setSelectedProduct] = useState<ProductToReview | null>(null);
	const [createData, setCreateData] = useState({
		rating: 5,
		title: "",
		comment: "",
		pros: [] as string[],
		cons: [] as string[],
	});

	useEffect(() => {
		loadData();
	}, [currentTab, page]);

	const loadData = async () => {
		setLoading(true);
		try {
			if (currentTab === 0) {
				// Load my reviews
				const result = await reviewService.getMyReviews(page, 10);
				setMyReviews(result.reviews);
				setTotalPages(result.totalPages);
			} else {
				// Load products to review
				const products = await reviewService.getProductsToReview();
				setProductsToReview(products);
			}
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi tải dữ liệu");
		} finally {
			setLoading(false);
		}
	};

	const handleDeleteReview = async (reviewId: string) => {
		if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;

		try {
			await reviewService.deleteReview(reviewId);
			toast.success("Xóa đánh giá thành công");
			loadData();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi xóa đánh giá");
		}
	};

	const handleEditClick = (review: Review) => {
		setEditingReview(review);
		setEditData({
			rating: review.rating,
			title: review.title || "",
			comment: review.comment || "",
			pros: review.pros || [],
			cons: review.cons || [],
		});
		setEditDialogOpen(true);
	};

	const handleUpdateReview = async () => {
		if (!editingReview) return;

		try {
			await reviewService.updateReview(editingReview.id, editData);
			toast.success("Cập nhật đánh giá thành công");
			setEditDialogOpen(false);
			loadData();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi cập nhật đánh giá");
		}
	};

	const handleCreateReviewClick = (product: ProductToReview) => {
		setSelectedProduct(product);
		setCreateData({
			rating: 5,
			title: "",
			comment: "",
			pros: [],
			cons: [],
		});
		setCreateDialogOpen(true);
	};

	const handleCreateReview = async () => {
		if (!selectedProduct) return;

		try {
			await reviewService.createReview({
				productId: selectedProduct.productId,
				...createData,
			});
			toast.success("Tạo đánh giá thành công! Đang chờ duyệt.");
			setCreateDialogOpen(false);
			loadData();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi tạo đánh giá");
		}
	};

	const getStatusChip = (status: string) => {
		switch (status) {
			case "APPROVED":
				return <Chip label="Đã duyệt" color="success" size="small" />;
			case "PENDING":
				return <Chip label="Chờ duyệt" color="warning" size="small" />;
			case "REJECTED":
				return <Chip label="Bị từ chối" color="error" size="small" />;
			default:
				return null;
		}
	};

	return (
		<Container maxWidth="lg" sx={{ py: 4 }}>
			<Typography variant="h4" gutterBottom fontWeight="bold">
				Đánh giá của tôi
			</Typography>

			<Tabs value={currentTab} onChange={(e, v) => setCurrentTab(v)} sx={{ mb: 3 }}>
				<Tab label="Đánh giá đã viết" />
				<Tab label="Sản phẩm chưa đánh giá" />
			</Tabs>

			{loading ? (
				<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
					<CircularProgress />
				</Box>
			) : (
				<>
					{/* Tab 0: My Reviews */}
					{currentTab === 0 && (
						<Box>
							{myReviews.length === 0 ? (
								<Alert severity="info">Bạn chưa có đánh giá nào</Alert>
							) : (
								<Stack spacing={2}>
									{myReviews.map((review) => (
										<Card key={review.id} variant="outlined" sx={{ borderRadius: 2, transition: "box-shadow var(--transition-normal)", "&:hover": { boxShadow: "var(--shadow-md)" } }}>
											<CardContent>
												<Grid container spacing={2}>
													{/* Product Image */}
													<Grid item xs={12} md={2}>
														<Box
															component="img"
															src={
																review.productImage ||
																"/placeholder.png"
															}
															alt={review.productName}
															sx={{
																width: "100%",
																height: 120,
																objectFit: "cover",
																borderRadius: 1,
															}}
														/>
													</Grid>

													{/* Review Content */}
													<Grid item xs={12} md={10}>
														<Box
															sx={{
																display: "flex",
																justifyContent: "space-between",
																mb: 1,
															}}
														>
															<Box>
																<Typography
																	variant="h6"
																	sx={{ cursor: "pointer" }}
																	onClick={() =>
																		navigate(
																			`/products/${review.productId}`,
																		)
																	}
																>
																	{review.productName}
																</Typography>
																<Box
																	sx={{
																		display: "flex",
																		alignItems: "center",
																		gap: 1,
																	}}
																>
																	<Rating
																		value={review.rating}
																		readOnly
																		size="small"
																	/>
																	{review.isVerifiedPurchase && (
																		<Chip
																			icon={<Verified />}
																			label="Đã mua hàng"
																			size="small"
																			color="primary"
																			variant="outlined"
																		/>
																	)}
																	{getStatusChip(review.status)}
																</Box>
															</Box>

															<Box>
																{review.status !== "REJECTED" && (
																	<IconButton
																		size="small"
																		color="primary"
																		onClick={() =>
																			handleEditClick(review)
																		}
																	>
																		<Edit />
																	</IconButton>
																)}
																<IconButton
																	size="small"
																	color="error"
																	onClick={() =>
																		handleDeleteReview(review.id)
																	}
																>
																	<Delete />
																</IconButton>
															</Box>
														</Box>

														{review.title && (
															<Typography
																variant="subtitle1"
																fontWeight="bold"
																gutterBottom
															>
																{review.title}
															</Typography>
														)}

														{review.comment && (
															<Typography
																variant="body2"
																color="text.secondary"
																sx={{ mb: 1 }}
															>
																{review.comment}
															</Typography>
														)}

														{review.pros && review.pros.length > 0 && (
															<Box sx={{ mb: 1 }}>
																<Typography
																	variant="caption"
																	color="success.main"
																	fontWeight="bold"
																>
																	Ưu điểm:
																</Typography>
																<Typography variant="body2">
																	{review.pros.join(", ")}
																</Typography>
															</Box>
														)}

														{review.cons && review.cons.length > 0 && (
															<Box sx={{ mb: 1 }}>
																<Typography
																	variant="caption"
																	color="error.main"
																	fontWeight="bold"
																>
																	Nhược điểm:
																</Typography>
																<Typography variant="body2">
																	{review.cons.join(", ")}
																</Typography>
															</Box>
														)}

														{review.adminResponse && (
															<Alert severity="info" sx={{ mt: 2 }}>
																<Typography
																	variant="subtitle2"
																	fontWeight="bold"
																>
																	Phản hồi từ Shop:
																</Typography>
																<Typography variant="body2">
																	{review.adminResponse}
																</Typography>
															</Alert>
														)}

														<Typography
															variant="caption"
															color="text.secondary"
															sx={{ mt: 1 }}
														>
															{new Date(review.createdAt).toLocaleString(
																"vi-VN",
															)}
														</Typography>
													</Grid>
												</Grid>
											</CardContent>
										</Card>
									))}
								</Stack>
							)}

							{/* Pagination */}
							{totalPages > 1 && (
								<Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
									<Button
										disabled={page === 1}
										onClick={() => setPage((p) => p - 1)}
										sx={{ mr: 1 }}
									>
										Trước
									</Button>
									<Typography sx={{ mx: 2, alignSelf: "center" }}>
										Trang {page} / {totalPages}
									</Typography>
									<Button
										disabled={page === totalPages}
										onClick={() => setPage((p) => p + 1)}
										sx={{ ml: 1 }}
									>
										Sau
									</Button>
								</Box>
							)}
						</Box>
					)}

					{/* Tab 1: Products to Review */}
					{currentTab === 1 && (
						<Box>
							{productsToReview.length === 0 ? (
								<Alert severity="info">Không có sản phẩm nào cần đánh giá</Alert>
							) : (
								<Grid container spacing={2}>
									{productsToReview.map((product) => (
										<Grid item xs={12} md={6} key={product.productId}>
											<Card variant="outlined" sx={{ borderRadius: 2, transition: "box-shadow var(--transition-normal)", "&:hover": { boxShadow: "var(--shadow-md)" } }}>
												<CardContent>
													<Grid container spacing={2} alignItems="center">
														<Grid item xs={4}>
															<Box
																component="img"
																src={
																	product.productImage ||
																	"/placeholder.png"
																}
																alt={product.productName}
																sx={{
																	width: "100%",
																	height: 100,
																	objectFit: "cover",
																	borderRadius: 1,
																}}
															/>
														</Grid>
														<Grid item xs={8}>
															<Typography variant="h6" gutterBottom>
																{product.productName}
															</Typography>
															<Typography
																variant="caption"
																color="text.secondary"
															>
																Đã mua:{" "}
																{new Date(
																	product.orderDate,
																).toLocaleDateString("vi-VN")}
															</Typography>
															<Box sx={{ mt: 1 }}>
																<Button
																	variant="contained"
																	size="small"
																	startIcon={<Add />}
																	onClick={() =>
																		handleCreateReviewClick(
																			product,
																		)
																	}
																	fullWidth
																>
																	Viết đánh giá
																</Button>
															</Box>
														</Grid>
													</Grid>
												</CardContent>
											</Card>
										</Grid>
									))}
								</Grid>
							)}
						</Box>
					)}
				</>
			)}

			{/* Edit Review Dialog */}
			<Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
				<DialogTitle>Chỉnh sửa đánh giá</DialogTitle>
				<DialogContent>
					<Stack spacing={2} sx={{ mt: 1 }}>
						<Box>
							<Typography gutterBottom>Đánh giá:</Typography>
							<Rating
								value={editData.rating}
								onChange={(e, v) => setEditData({ ...editData, rating: v || 1 })}
							/>
						</Box>

						<TextField
							label="Tiêu đề"
							value={editData.title}
							onChange={(e) => setEditData({ ...editData, title: e.target.value })}
							fullWidth
						/>

						<TextField
							label="Nhận xét"
							value={editData.comment}
							onChange={(e) => setEditData({ ...editData, comment: e.target.value })}
							multiline
							rows={4}
							fullWidth
						/>

						<TextField
							label="Ưu điểm (cách nhau bởi dấu phẩy)"
							value={editData.pros.join(", ")}
							onChange={(e) =>
								setEditData({
									...editData,
									pros: e.target.value.split(",").map((s) => s.trim()),
								})
							}
							fullWidth
						/>

						<TextField
							label="Nhược điểm (cách nhau bởi dấu phẩy)"
							value={editData.cons.join(", ")}
							onChange={(e) =>
								setEditData({
									...editData,
									cons: e.target.value.split(",").map((s) => s.trim()),
								})
							}
							fullWidth
						/>
					</Stack>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setEditDialogOpen(false)}>Hủy</Button>
					<Button onClick={handleUpdateReview} variant="contained">
						Cập nhật
					</Button>
				</DialogActions>
			</Dialog>

			{/* Create Review Dialog */}
			<Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
				<DialogTitle>Viết đánh giá cho {selectedProduct?.productName}</DialogTitle>
				<DialogContent>
					<Stack spacing={2} sx={{ mt: 1 }}>
						<Box>
							<Typography gutterBottom>Đánh giá:</Typography>
							<Rating
								value={createData.rating}
								onChange={(e, v) => setCreateData({ ...createData, rating: v || 1 })}
							/>
						</Box>

						<TextField
							label="Tiêu đề"
							value={createData.title}
							onChange={(e) => setCreateData({ ...createData, title: e.target.value })}
							fullWidth
						/>

						<TextField
							label="Nhận xét"
							value={createData.comment}
							onChange={(e) => setCreateData({ ...createData, comment: e.target.value })}
							multiline
							rows={4}
							fullWidth
							required
						/>

						<TextField
							label="Ưu điểm (cách nhau bởi dấu phẩy)"
							value={createData.pros.join(", ")}
							onChange={(e) =>
								setCreateData({
									...createData,
									pros: e.target.value
										.split(",")
										.map((s) => s.trim())
										.filter(Boolean),
								})
							}
							fullWidth
						/>

						<TextField
							label="Nhược điểm (cách nhau bởi dấu phẩy)"
							value={createData.cons.join(", ")}
							onChange={(e) =>
								setCreateData({
									...createData,
									cons: e.target.value
										.split(",")
										.map((s) => s.trim())
										.filter(Boolean),
								})
							}
							fullWidth
						/>
					</Stack>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setCreateDialogOpen(false)}>Hủy</Button>
					<Button onClick={handleCreateReview} variant="contained">
						Gửi đánh giá
					</Button>
				</DialogActions>
			</Dialog>
		</Container>
	);
};

export default MyReviewsPage;
