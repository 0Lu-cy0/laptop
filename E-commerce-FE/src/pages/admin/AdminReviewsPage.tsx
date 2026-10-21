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
	Stack,
	IconButton,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	Alert,
	Tabs,
	Tab,
	Select,
	MenuItem,
	FormControl,
	InputLabel,
	CircularProgress,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	TablePagination,
} from "@mui/material";
import { CheckCircle, Cancel, Delete, Visibility, Verified, FilterList, Reply } from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import reviewService, { Review } from "../../services/reviewService";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";

const AdminReviewsPage: React.FC = () => {
	const navigate = useNavigate();
	const [reviews, setReviews] = useState<Review[]>([]);
	const [loading, setLoading] = useState(true);
	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(20);
	const [total, setTotal] = useState(0);
	const [statusFilter, setStatusFilter] = useState<string>("ALL");

	// Action dialog
	const [actionDialogOpen, setActionDialogOpen] = useState(false);
	const [selectedReview, setSelectedReview] = useState<Review | null>(null);
	const [actionStatus, setActionStatus] = useState<"APPROVED" | "REJECTED">("APPROVED");
	const [adminResponse, setAdminResponse] = useState("");

	useEffect(() => {
		loadReviews();
	}, [page, rowsPerPage, statusFilter]);

	const loadReviews = async () => {
		setLoading(true);
		try {
			const status = statusFilter === "ALL" ? undefined : statusFilter;
			const result = await reviewService.getAllReviews(page + 1, rowsPerPage, status);
			setReviews(result.reviews);
			setTotal(result.total);
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi tải dữ liệu");
		} finally {
			setLoading(false);
		}
	};

	const handleActionClick = (review: Review, status: "APPROVED" | "REJECTED") => {
		setSelectedReview(review);
		setActionStatus(status);
		setAdminResponse("");
		setActionDialogOpen(true);
	};

	const handleActionConfirm = async () => {
		if (!selectedReview) return;

		try {
			await reviewService.adminReviewAction(selectedReview.id, actionStatus, adminResponse || undefined);
			toast.success(actionStatus === "APPROVED" ? "Đã duyệt đánh giá" : "Đã từ chối đánh giá");
			setActionDialogOpen(false);
			loadReviews();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi xử lý đánh giá");
		}
	};

	const handleDeleteReview = async (reviewId: string) => {
		if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;

		try {
			await reviewService.adminDeleteReview(reviewId);
			toast.success("Xóa đánh giá thành công");
			loadReviews();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Lỗi khi xóa đánh giá");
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

	// Nền tint trạng thái: alpha của *.main (token) thay cho *.light đặc —
	// trạng thái vẫn có Chip + nhãn chữ đi kèm, không chỉ phân biệt bằng màu.
	const getStatusBg = (theme: Theme, status: string) => {
		switch (status) {
			case "APPROVED":
				return alpha(theme.palette.success.main, 0.08);
			case "PENDING":
				return alpha(theme.palette.warning.main, 0.08);
			case "REJECTED":
				return alpha(theme.palette.error.main, 0.08);
			default:
				return theme.palette.grey[100];
		}
	};

	return (
		<AdminLayout>
			<Container maxWidth="xl" sx={{ py: 4 }}>
				<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
					<Typography variant="h4" fontWeight="bold">
						Quản lý đánh giá
					</Typography>

					<FormControl size="small" sx={{ minWidth: 200 }}>
						<InputLabel>Trạng thái</InputLabel>
						<Select
							value={statusFilter}
							label="Trạng thái"
							onChange={(e) => setStatusFilter(e.target.value)}
						>
							<MenuItem value="ALL">Tất cả</MenuItem>
							<MenuItem value="PENDING">Chờ duyệt</MenuItem>
							<MenuItem value="APPROVED">Đã duyệt</MenuItem>
							<MenuItem value="REJECTED">Bị từ chối</MenuItem>
						</Select>
					</FormControl>
				</Box>

				{loading ? (
					<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
						<CircularProgress />
					</Box>
				) : (
					<>
						<TableContainer component={Paper}>
							<Table>
								<TableHead sx={{ bgcolor: "primary.main" }}>
									<TableRow>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Sản phẩm
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Người dùng
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Đánh giá
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Nội dung
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Trạng thái
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }}>
											Ngày tạo
										</TableCell>
										<TableCell sx={{ color: "primary.contrastText", fontWeight: "bold" }} align="center">
											Thao tác
										</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{reviews.length === 0 ? (
										<TableRow>
											<TableCell colSpan={7} align="center">
												<Alert severity="info">Không có đánh giá nào</Alert>
											</TableCell>
										</TableRow>
									) : (
										reviews.map((review) => (
											<TableRow
												key={review.id}
												sx={(theme) => ({
													bgcolor: getStatusBg(theme, review.status),
													"&:hover": { bgcolor: "action.hover" },
												})}
											>
												{/* Product */}
												<TableCell>
													<Box
														sx={{
															display: "flex",
															alignItems: "center",
															gap: 1,
														}}
													>
														<Box
															component="img"
															src={
																review.productImage ||
																"/placeholder.png"
															}
															alt={review.productName}
															sx={{
																width: 50,
																height: 50,
																objectFit: "cover",
																borderRadius: 1,
															}}
														/>
														<Box>
															<Typography
																variant="body2"
																fontWeight="bold"
																sx={{ cursor: "pointer" }}
																onClick={() =>
																	navigate(
																		`/products/${review.productId}`,
																	)
																}
															>
																{review.productName.length > 30
																	? review.productName.substring(
																			0,
																			30,
																	  ) + "..."
																	: review.productName}
															</Typography>
														</Box>
													</Box>
												</TableCell>

												{/* User */}
												<TableCell>
													<Box
														sx={{
															display: "flex",
															alignItems: "center",
															gap: 1,
														}}
													>
														<Avatar
															src={review.userAvatar}
															sx={{ width: 32, height: 32 }}
														>
															{review.userName.charAt(0)}
														</Avatar>
														<Box>
															<Typography variant="body2">
																{review.userName}
															</Typography>
															{review.isVerifiedPurchase && (
																<Chip
																	icon={<Verified />}
																	label="Đã mua"
																	size="small"
																	color="primary"
																	variant="outlined"
																	sx={{ height: 20 }}
																/>
															)}
														</Box>
													</Box>
												</TableCell>

												{/* Rating */}
												<TableCell>
													<Rating value={review.rating} readOnly size="small" />
												</TableCell>

												{/* Content */}
												<TableCell>
													{review.title && (
														<Typography
															variant="body2"
															fontWeight="bold"
															gutterBottom
														>
															{review.title.length > 30
																? review.title.substring(0, 30) + "..."
																: review.title}
														</Typography>
													)}
													{review.comment && (
														<Typography
															variant="caption"
															color="text.secondary"
														>
															{review.comment.length > 50
																? review.comment.substring(0, 50) +
																  "..."
																: review.comment}
														</Typography>
													)}
												</TableCell>

												{/* Status */}
												<TableCell>{getStatusChip(review.status)}</TableCell>

												{/* Date */}
												<TableCell>
													<Typography variant="caption">
														{new Date(review.createdAt).toLocaleDateString(
															"vi-VN",
														)}
													</Typography>
												</TableCell>

												{/* Actions */}
												<TableCell align="center">
													<Stack
														direction="row"
														spacing={0.5}
														justifyContent="center"
													>
														{review.status === "PENDING" && (
															<>
																<IconButton
																	size="small"
																	color="success"
																	onClick={() =>
																		handleActionClick(
																			review,
																			"APPROVED",
																		)
																	}
																	title="Duyệt"
																>
																	<CheckCircle />
																</IconButton>
																<IconButton
																	size="small"
																	color="error"
																	onClick={() =>
																		handleActionClick(
																			review,
																			"REJECTED",
																		)
																	}
																	title="Từ chối"
																>
																	<Cancel />
																</IconButton>
															</>
														)}
														<IconButton
															size="small"
															color="primary"
															onClick={() =>
																handleActionClick(review, "APPROVED")
															}
															title="Phản hồi đánh giá"
														>
															<Reply />
														</IconButton>
														{review.status === "APPROVED" && (
															<IconButton
																size="small"
																color="error"
																onClick={() =>
																	handleActionClick(
																		review,
																		"REJECTED",
																	)
																}
																title="Từ chối"
															>
																<Cancel />
															</IconButton>
														)}
														{review.status === "REJECTED" && (
															<IconButton
																size="small"
																color="success"
																onClick={() =>
																	handleActionClick(
																		review,
																		"APPROVED",
																	)
																}
																title="Duyệt"
															>
																<CheckCircle />
															</IconButton>
														)}
														<IconButton
															size="small"
															color="error"
															onClick={() => handleDeleteReview(review.id)}
															title="Xóa"
														>
															<Delete />
														</IconButton>
													</Stack>
												</TableCell>
											</TableRow>
										))
									)}
								</TableBody>
							</Table>
						</TableContainer>

						<TablePagination
							component="div"
							count={total}
							page={page}
							onPageChange={(e, newPage) => setPage(newPage)}
							rowsPerPage={rowsPerPage}
							onRowsPerPageChange={(e) => {
								setRowsPerPage(parseInt(e.target.value, 10));
								setPage(0);
							}}
							labelRowsPerPage="Số hàng mỗi trang:"
							labelDisplayedRows={({ from, to, count }) => `${from}-${to} trong ${count}`}
						/>
					</>
				)}

				{/* Action Dialog */}
				<Dialog open={actionDialogOpen} onClose={() => setActionDialogOpen(false)} maxWidth="sm" fullWidth>
					<DialogTitle>
						{actionStatus === "APPROVED" ? "Duyệt đánh giá" : "Từ chối đánh giá"}
					</DialogTitle>
					<DialogContent>
						{selectedReview && (
							<Box sx={{ mb: 2 }}>
								<Typography variant="subtitle2" color="text.secondary">
									Sản phẩm: {selectedReview.productName}
								</Typography>
								<Typography variant="subtitle2" color="text.secondary">
									Người đánh giá: {selectedReview.userName}
								</Typography>
								<Box sx={{ display: "flex", alignItems: "center", gap: 1, my: 1 }}>
									<Rating value={selectedReview.rating} readOnly size="small" />
									<Typography variant="body2">{selectedReview.title}</Typography>
								</Box>
								<Typography variant="body2" color="text.secondary">
									{selectedReview.comment}
								</Typography>
							</Box>
						)}

						<TextField
							label="Phản hồi từ admin (tùy chọn)"
							value={adminResponse}
							onChange={(e) => setAdminResponse(e.target.value)}
							multiline
							rows={4}
							fullWidth
							placeholder="Nhập phản hồi hoặc lý do từ chối..."
						/>
					</DialogContent>
					<DialogActions>
						<Button onClick={() => setActionDialogOpen(false)}>Hủy</Button>
						<Button
							onClick={handleActionConfirm}
							variant="contained"
							color={actionStatus === "APPROVED" ? "success" : "error"}
						>
							Xác nhận
						</Button>
					</DialogActions>
				</Dialog>
			</Container>
		</AdminLayout>
	);
};

export default AdminReviewsPage;
