import React, { useState, useEffect } from "react";
import {
	Container,
	Grid,
	Typography,
	Box,
	Paper,
	Button,
	Chip,
	Rating,
	CircularProgress,
	Alert,
	Card,
	CardContent,
	IconButton,
	Tabs,
	Tab,
	useMediaQuery,
} from "@mui/material";
import {
	ShoppingCart,
	FavoriteBorder,
	Share,
	Add,
	Remove,
	Verified,
	ThumbUp,
} from "@mui/icons-material";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import { useLaptop } from "../../hooks/useLaptops";
import { useCart } from "../../contexts/CartContext";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/pagination";
import "swiper/css/navigation";
import reviewService, { Review, ReviewStats } from "../../services/reviewService";
import toast from "react-hot-toast";
import { useAuth } from "../../contexts/AuthContext";
import { tokens } from "../../theme/tokens";

/** Sao đánh giá ăn token warning (SPEC 3.3) thay cho vàng mặc định của MUI Rating. */
const ratingSx = {
	"& .MuiRating-iconFilled": { color: "warning.main" },
	"& .MuiRating-iconHover": { color: "warning.dark" },
};

/** Nâng thẻ nhẹ khi hover — chỉ khi người dùng không chọn giảm chuyển động. */
const interactiveCardSx = {
	transition: "box-shadow var(--transition-fast), transform var(--transition-fast)",
	"@media (prefers-reduced-motion: no-preference)": {
		"&:hover": { boxShadow: 3, transform: "translateY(-2px)" },
	},
};

/** Hàng thông số: nền hover nhẹ để dễ quét mắt, chuyển màu theo token transition. */
const specRowSx = {
	display: "flex",
	justifyContent: "space-between",
	py: 0.5,
	px: 1,
	mx: -1,
	borderRadius: "var(--radius-sm)",
	transition: "background-color var(--transition-fast)",
	"&:hover": { bgcolor: "action.hover" },
};

/** Nút CTA: nhấc 1px khi hover (transform rẻ, không chặn/không làm chậm thao tác bấm). */
const ctaButtonSx = {
	flex: 1,
	transition: "transform var(--transition-fast), box-shadow var(--transition-fast)",
	"@media (prefers-reduced-motion: no-preference)": {
		"&:hover": { transform: "translateY(-1px)" },
	},
};

interface TabPanelProps {
	children?: React.ReactNode;
	index: number;
	value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => {
	return (
		<div
			role="tabpanel"
			hidden={value !== index}
			id={`simple-tabpanel-${index}`}
			aria-labelledby={`simple-tab-${index}`}
			{...other}
		>
			{value === index && <Box sx={{ p: 3 }}>{children}</Box>}
		</div>
	);
};

const ProductDetailPage: React.FC = () => {
	const { id } = useParams<{ id: string }>();
	const { laptop, loading, error } = useLaptop(id);
	const { addToCart, addToCartAndSelect } = useCart();
	const { user } = useAuth();
	const navigate = useNavigate();
	const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [quantity, setQuantity] = useState(1);
	const [tabValue, setTabValue] = useState(0);

	// Review states
	const [reviews, setReviews] = useState<Review[]>([]);
	const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);
	const [reviewsLoading, setReviewsLoading] = useState(false);
	const [reviewPage, setReviewPage] = useState(1);
	const [reviewTotalPages, setReviewTotalPages] = useState(1);
	const [reviewFilter, setReviewFilter] = useState<number | undefined>(undefined);
	const [reviewSort, setReviewSort] = useState<"newest" | "oldest" | "highest" | "lowest" | "helpful">("newest");

	// Scroll to top khi vào trang (tắt cuộn mượt khi người dùng chọn giảm chuyển động)
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
	}, [id, prefersReducedMotion]);

	// Load reviews khi tab = 2 (Reviews)
	useEffect(() => {
		if (tabValue === 2 && id) {
			loadReviews();
			loadReviewStats();
		}
	}, [tabValue, id, reviewPage, reviewFilter, reviewSort]);

	const loadReviews = async () => {
		if (!id) return;
		setReviewsLoading(true);
		try {
			const result = await reviewService.getProductReviews(id, reviewPage, 10, reviewFilter, reviewSort);
			setReviews(result.reviews);
			setReviewTotalPages(result.totalPages);
		} catch (error: any) {
			console.error("Error loading reviews:", error);
		} finally {
			setReviewsLoading(false);
		}
	};

	const loadReviewStats = async () => {
		if (!id) return;
		try {
			const stats = await reviewService.getProductReviewStats(id);
			setReviewStats(stats);
		} catch (error: any) {
			console.error("Error loading review stats:", error);
		}
	};

	const handleLikeReview = async (reviewId: string, action: "like" | "dislike" | "remove") => {
		try {
			await reviewService.likeReview(reviewId, action);
			loadReviews(); // Reload để cập nhật like count
		} catch (error: any) {
			toast.error("Lỗi khi thao tác");
		}
	};

	const handleAddToCart = async () => {
		if (laptop) {
			await addToCart(laptop.id, quantity);
		}
	};

	const handleBuyNow = async () => {
		if (laptop) {
			try {
				// Thêm vào giỏ hàng và tự động chọn sản phẩm
				await addToCartAndSelect(laptop.id, quantity);
				// Chuyển đến trang giỏ hàng
				navigate("/cart");
			} catch (error) {
				console.error("Error in buy now:", error);
			}
		}
	};

	const handleQuantityChange = (delta: number) => {
		const newQuantity = Math.max(1, Math.min(quantity + delta, laptop?.stock || 1));
		setQuantity(newQuantity);
	};

	const formatPrice = (price: string | number) => {
		const numPrice = typeof price === "string" ? parseFloat(price) : price;
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(numPrice);
	};


	// Dữ liệu THẬT từ detail response GET /api/products/:id (không còn mock).
	const hasText = (v?: string | number | null) =>
		typeof v === "string" ? v.trim().length > 0 : v != null && String(v).trim().length > 0;

	/** Ảnh gallery: images[] (sắp theo sortOrder) → thumbnailImage → placeholder. */
	const galleryImages: string[] = (() => {
		const imgs = (laptop?.images ?? [])
			.filter((img) => typeof img?.imageUrl === "string" && img.imageUrl.trim().length > 0)
			.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
			.map((img) => img.imageUrl);
		if (imgs.length > 0) return imgs;
		if (laptop?.thumbnailImage && laptop.thumbnailImage.trim().length > 0) return [laptop.thumbnailImage];
		return ["/images/laptop-placeholder.jpg"];
	})();

	const fullDescription = (laptop?.description ?? "").trim();
	const descriptionBlocks = fullDescription ? fullDescription.split("\n\n") : [];
	const summaryBlock = descriptionBlocks.length > 0 ? descriptionBlocks[0] : "";

	/** Tóm tắt cạnh giá: khối đầu của description, cắt ~200 ký tự tại biên từ. */
	const shortSummary = (() => {
		if (!summaryBlock) return "";
		if (summaryBlock.length <= 200) return summaryBlock;
		const cut = summaryBlock.slice(0, 200);
		const lastSpace = cut.lastIndexOf(" ");
		return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut) + "…";
	})();

	/** Trọng lượng: JSON thực tế trả chuỗi decimal ("1.70") — xử lý phòng thủ cả number lẫn string. */
	const weightText: string | null = (() => {
		if (laptop?.weight == null) return null;
		const w = Number(laptop.weight);
		if (!Number.isFinite(w)) return null;
		return `${w.toLocaleString("vi-VN")} kg`;
	})();

	const screenDisplay = [laptop?.screenSize, laptop?.refreshRate]
		.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
		.join(" · ");

	/** "Thông số cơ bản" cạnh giá — chỉ giữ hàng có dữ liệu thật. */
	const basicSpecs: { label: string; value: string }[] = [
		{ label: "CPU:", value: laptop?.processor ?? "" },
		{ label: "RAM:", value: laptop?.ram ?? "" },
		{ label: "Ổ cứng:", value: laptop?.storage ?? "" },
		{ label: "Màn hình:", value: screenDisplay },
	].filter((spec) => hasText(spec.value));

	/** "Đặc điểm nổi bật" — chỉ giữ ý có dữ liệu từ cột typed của chính sản phẩm. */
	const highlightPoints: string[] = [
		laptop?.processor ? `Hiệu năng mạnh mẽ với chip ${laptop.processor}` : null,
		laptop?.ram ? `Bộ nhớ RAM ${laptop.ram} cho đa nhiệm mượt mà` : null,
		laptop?.storage ? `Ổ cứng ${laptop.storage} tốc độ cao` : null,
		screenDisplay ? `Màn hình ${screenDisplay} sắc nét` : null,
		laptop?.graphics ? `Card đồ họa ${laptop.graphics}` : null,
	].filter((x): x is string => x !== null);

	/** Tab "Thông số kỹ thuật": mảng định nghĩa có thứ tự, ẩn ô trống (Pin bỏ — API không trả). */
	const specRows: { label: string; value: string }[] = [
		{ label: "Bộ xử lý", value: laptop?.processor ?? "" },
		{ label: "Bộ nhớ RAM", value: laptop?.ram ?? "" },
		{ label: "Ổ cứng", value: laptop?.storage ?? "" },
		{ label: "Màn hình", value: laptop?.screenSize ?? "" },
		{ label: "Tần số quét", value: laptop?.refreshRate ?? "" },
		{ label: "Card đồ họa", value: laptop?.graphics ?? "" },
		{ label: "Hệ điều hành", value: laptop?.operatingSystem ?? "" },
		{ label: "Màu sắc", value: laptop?.color ?? "" },
		{ label: "Trọng lượng", value: weightText ?? "" },
	].filter((row) => hasText(row.value));

	/** Render description thật (8 mục + FAQ) theo dấu phân đoạn \n\n / \n của seed; đường lui pre-line. */
	const renderDescriptionBlocks = (): React.ReactNode => {
		if (!fullDescription) return null;
		try {
			const nodes: React.ReactNode[] = [];
			descriptionBlocks.forEach((block, bi) => {
				const lines = block
					.split("\n")
					.map((l) => l.trim())
					.filter((l) => l.length > 0);
				if (lines.length === 0) return;
				if (lines.length > 1 && lines[0] === "Câu hỏi thường gặp") {
					nodes.push(
						<Typography key={bi} variant="h6" gutterBottom sx={{ mt: 2 }}>
							Câu hỏi thường gặp
						</Typography>,
					);
					let i = 1;
					while (i < lines.length) {
						const q = lines[i];
						const a = lines[i + 1];
						if (q.startsWith("Hỏi:") && a && a.startsWith("Đáp:")) {
							nodes.push(
								<Box key={`${bi}-qa-${i}`} sx={{ mb: 2 }}>
									<Typography
										variant="subtitle2"
										sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}
									>
										{q}
									</Typography>
									<Typography variant="body2" color="text.secondary">
										{a}
									</Typography>
								</Box>,
							);
							i += 2;
						} else {
							nodes.push(
								<Typography key={`${bi}-line-${i}`} variant="body2" paragraph>
									{q}
									</Typography>,
								);
							i += 1;
						}
					}
					return;
				}
				if (lines.length > 1) {
					// Lọc bỏ dòng meta trỏ tới khối specifications (API không trả trường này)
					const rows = lines
						.filter((l) => !l.startsWith("Thông số kỹ thuật: Xem khối specifications"))
						.map((line) => {
							const sep = line.indexOf(": ");
							if (sep > 0) return { label: line.slice(0, sep), text: line.slice(sep + 2) };
							return null;
						})
						.filter((r): r is { label: string; text: string } => r !== null);
					if (rows.length === 0) {
						nodes.push(
							<Typography key={bi} variant="body1" paragraph sx={{ whiteSpace: "pre-line" }}>
								{block}
							</Typography>,
						);
						return;
					}
					rows.forEach((row, ri) => {
						nodes.push(
							<Typography key={`${bi}-row-${ri}`} variant="body1" paragraph>
								<Typography component="span" variant="subtitle2">
									{row.label}:{" "}
								</Typography>
								{row.text}
							</Typography>,
						);
					});
					return;
				}
				nodes.push(
					<Typography key={bi} variant="body1" paragraph>
						{block}
					</Typography>,
				);
			});
			if (nodes.length === 0) throw new Error("empty parse");
			return <>{nodes}</>;
		} catch {
			return (
				<Typography variant="body1" paragraph sx={{ whiteSpace: "pre-line" }}>
					{fullDescription}
				</Typography>
			);
		}
	};

	const discountPercentage = laptop?.discountPrice
		? Math.round(((parseFloat(laptop.price) - parseFloat(laptop.discountPrice)) / parseFloat(laptop.price)) * 100)
		: 0;

	const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
		setTabValue(newValue);
	};

	if (loading) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 6, minHeight: "calc(100vh - 64px - 200px)" }}>
					<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
						<CircularProgress />
					</Box>
				</Container>
			</Layout>
		);
	}

	if (error || !laptop) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 6, minHeight: "calc(100vh - 64px - 200px)" }}>
					<Alert severity="error">{error || "Không tìm thấy sản phẩm"}</Alert>
				</Container>
			</Layout>
		);
	}

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 6, minHeight: "calc(100vh - 64px - 200px)" }}>
				<Grid container spacing={4}>
					{/* Product Images */}
					<Grid item xs={12} md={6}>
						<Paper sx={{ p: 2, borderRadius: "var(--radius-lg)", overflow: "hidden" }}>
							<Swiper
								slidesPerView={1}
								spaceBetween={10}
								pagination={{ clickable: true }}
								speed={prefersReducedMotion ? 0 : tokens.transitions.duration.normal}
								style={
									{
										height: "400px",
										"--swiper-theme-color": "var(--primary-main)",
										"--swiper-pagination-color": "var(--primary-main)",
									} as React.CSSProperties
								}
							>
								{galleryImages.map((image, index) => (
									<SwiperSlide key={index}>
										<Box
											component="img"
											src={image}
											alt={`${laptop?.name || "Laptop"} - ${index + 1}`}
											sx={{
												width: "100%",
												height: "100%",
												objectFit: "cover",
												borderRadius: "var(--radius-md)",
												transition: prefersReducedMotion
													? "none"
													: "transform var(--transition-normal)",
												"@media (prefers-reduced-motion: no-preference)": {
													"&:hover": { transform: "scale(1.03)" },
												},
											}}
										/>
									</SwiperSlide>
								))}
							</Swiper>
						</Paper>
					</Grid>

					{/* Product Info */}
					<Grid item xs={12} md={6}>
						<Box sx={{ position: "sticky", top: 20 }}>
							<Typography variant="h4" component="h1" gutterBottom>
								{laptop.name}
							</Typography>

							<Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
								<Rating
									value={parseFloat(laptop?.rating || "0")}
									readOnly
									size="small"
									sx={ratingSx}
								/>
								<Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
									({laptop?.reviewCount || 0} đánh giá)
								</Typography>
							</Box>

							<Box sx={{ mb: 3 }}>
								<Typography
									variant="h4"
									sx={{
										fontWeight: "bold",
										// Có khuyến mãi: giá bán ăn token accent (SPEC quyết định 11);
										// không khuyến mãi: primary của palette.
										color: laptop?.discountPrice
											? tokens.colors.accent.main
											: "primary.main",
									}}
								>
									{formatPrice(laptop?.price || "0")}
								</Typography>
								{laptop?.discountPrice && (
									<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
										<Typography
											variant="h6"
											sx={{ textDecoration: "line-through" }}
											color="text.secondary"
										>
											{formatPrice(laptop.discountPrice)}
										</Typography>
										<Chip
											label={`Tiết kiệm ${discountPercentage}%`}
											color="error"
											size="small"
											sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}
										/>
									</Box>
								)}
							</Box>

							{shortSummary && (
								<Typography variant="body1" sx={{ mb: 3 }}>
									{shortSummary}
								</Typography>
							)}

							{basicSpecs.length > 0 && (
								<Box sx={{ mb: 3 }}>
									<Typography variant="subtitle1" gutterBottom>
										Thông số cơ bản:
									</Typography>
									<Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
										{basicSpecs.map((spec) => (
											<Box sx={specRowSx} key={spec.label}>
												<Typography variant="body2" color="text.secondary">
													{spec.label}
												</Typography>
												<Typography variant="body2">
													{spec.value}
												</Typography>
											</Box>
										))}
									</Box>
								</Box>
							)}

							{/* Quantity Selector */}
							<Box sx={{ mb: 3, display: "flex", alignItems: "center", gap: 2 }}>
								<Typography variant="subtitle1">Số lượng:</Typography>
								<Box
									sx={{
										display: "flex",
										alignItems: "center",
										border: "1px solid",
										borderColor: "divider",
										borderRadius: 1,
										transition: "border-color var(--transition-fast)",
										"&:hover": { borderColor: "primary.main" },
									}}
								>
									<IconButton
										size="small"
										aria-label="Giảm số lượng"
										onClick={() => handleQuantityChange(-1)}
									>
										<Remove />
									</IconButton>
									<Typography
										sx={{
											px: 2,
											minWidth: "60px",
											textAlign: "center",
											fontWeight: tokens.typography.fontWeight.medium,
										}}
									>
										{quantity}
									</Typography>
									<IconButton
										size="small"
										aria-label="Tăng số lượng"
										onClick={() => handleQuantityChange(1)}
									>
										<Add />
									</IconButton>
								</Box>
								<Typography variant="body2" color="text.secondary">
									({laptop.stock} sản phẩm có sẵn)
								</Typography>
							</Box>

							{/* Action Buttons */}
							<Box sx={{ display: "flex", gap: 2, mb: 3 }}>
								<Button
									variant="outlined"
									size="large"
									startIcon={<ShoppingCart />}
									onClick={handleAddToCart}
									disabled={laptop.stock === 0}
									sx={ctaButtonSx}
								>
									{laptop.stock === 0 ? "Hết hàng" : "Thêm vào giỏ hàng"}
								</Button>
								<Button
									variant="contained"
									size="large"
									onClick={handleBuyNow}
									disabled={laptop.stock === 0}
									sx={ctaButtonSx}
								>
									{laptop.stock === 0 ? "Hết hàng" : "Mua ngay"}
								</Button>
								<IconButton
									size="large"
									aria-label="Thêm vào yêu thích"
									sx={{
										transition: "color var(--transition-fast)",
										"&:hover": { color: "secondary.main" },
									}}
								>
									<FavoriteBorder />
								</IconButton>
								<IconButton
									size="large"
									aria-label="Chia sẻ sản phẩm"
									sx={{
										transition: "color var(--transition-fast)",
										"&:hover": { color: "primary.main" },
									}}
								>
									<Share />
								</IconButton>
							</Box>

							{laptop.stock > 0 && laptop.stock <= 5 && (
								<Alert severity="warning" sx={{ mb: 2 }}>
									Chỉ còn {laptop.stock} sản phẩm trong kho!
								</Alert>
							)}
						</Box>
					</Grid>
				</Grid>

				{/* Product Details Tabs */}
				<Box sx={{ mt: 6 }}>
					<Paper sx={{ width: "100%" }}>
						<Box sx={{ borderBottom: 1, borderColor: "divider" }}>
							<Tabs value={tabValue} onChange={handleTabChange}>
								<Tab label="Mô tả chi tiết" />
								<Tab label="Thông số kỹ thuật" />
								<Tab label="Đánh giá" />
							</Tabs>
						</Box>
						<TabPanel value={tabValue} index={0}>
							{renderDescriptionBlocks()}
							{highlightPoints.length > 0 && (
								<React.Fragment>
									<Typography variant="h6" gutterBottom>
										Đặc điểm nổi bật:
									</Typography>
									<Typography variant="body2" component="div">
										<ul>
											{highlightPoints.map((point) => (
												<li key={point}>{point}</li>
											))}
										</ul>
									</Typography>
								</React.Fragment>
							)}
						</TabPanel>
						<TabPanel value={tabValue} index={1}>
							<Grid container spacing={2}>
								{specRows.map((row) => (
									<Grid item xs={12} md={6} key={row.label}>
										<Card variant="outlined" sx={interactiveCardSx}>
											<CardContent>
												<Typography variant="subtitle2" color="primary" gutterBottom>
													{row.label}
												</Typography>
												<Typography variant="body2">{row.value}</Typography>
											</CardContent>
										</Card>
									</Grid>
								))}
							</Grid>
						</TabPanel>
						<TabPanel value={tabValue} index={2}>
							{/* Review Stats */}
							{reviewStats && (
								<Box sx={{ mb: 4 }}>
									<Grid container spacing={3}>
										<Grid item xs={12} md={4}>
											<Card variant="outlined">
												<CardContent sx={{ textAlign: "center" }}>
													<Typography
														variant="h2"
														fontWeight="bold"
														color="primary"
													>
														{reviewStats.averageRating.toFixed(1)}
													</Typography>
													<Rating
														value={reviewStats.averageRating}
														readOnly
														precision={0.1}
														size="large"
														sx={ratingSx}
													/>
													<Typography
														variant="body2"
														color="text.secondary"
														sx={{ mt: 1 }}
													>
														{reviewStats.totalReviews} đánh giá
													</Typography>
												</CardContent>
											</Card>
										</Grid>

										<Grid item xs={12} md={8}>
											<Card variant="outlined">
												<CardContent>
													{[5, 4, 3, 2, 1].map((star) => (
														<Box
															key={star}
															sx={{
																display: "flex",
																alignItems: "center",
																mb: 1,
																py: 0.5,
																px: 1,
																mx: -1,
																borderRadius: "var(--radius-sm)",
																cursor: "pointer",
																// Hàng đang được chọn làm bộ lọc nổi rõ bằng nền tint primary
																bgcolor:
																	reviewFilter === star
																		? tokens.colors.primary.bg
																		: "transparent",
																transition:
																	"background-color var(--transition-fast)",
																"&:hover": {
																	bgcolor:
																		reviewFilter === star
																			? tokens.colors.primary.bg
																			: "action.hover",
																},
															}}
															onClick={() =>
																setReviewFilter(
																	reviewFilter === star
																		? undefined
																		: star,
																)
															}
														>
															<Typography
																variant="body2"
																sx={{
																	width: 60,
																	fontWeight:
																		reviewFilter === star
																			? tokens.typography.fontWeight
																					.semiBold
																			: tokens.typography.fontWeight
																					.regular,
																	color:
																		reviewFilter === star
																			? "primary.dark"
																			: "inherit",
																}}
															>
																{star} sao
															</Typography>
															<Box
																sx={{
																	flex: 1,
																	mx: 2,
																	height: 8,
																	bgcolor: "grey.200",
																	borderRadius: 1,
																	overflow: "hidden",
																}}
															>
																<Box
																	sx={{
																		width: `${
																			reviewStats.totalReviews >
																			0
																				? (reviewStats
																						.ratingDistribution[
																						star as keyof typeof reviewStats.ratingDistribution
																				  ] /
																						reviewStats.totalReviews) *
																				  100
																				: 0
																		}%`,
																		height: "100%",
																		bgcolor: "primary.main",
																		transition:
																			"width var(--transition-normal)",
																	}}
																/>
															</Box>
															<Typography
																variant="body2"
																sx={{ width: 40, textAlign: "right" }}
															>
																{
																	reviewStats.ratingDistribution[
																		star as keyof typeof reviewStats.ratingDistribution
																	]
																}
															</Typography>
														</Box>
													))}
													<Typography
														variant="caption"
														color="success.main"
														sx={{ mt: 1, display: "block" }}
													>
														{reviewStats.verifiedPurchasePercentage}% đánh giá
														từ người đã mua hàng
													</Typography>
												</CardContent>
											</Card>
										</Grid>
									</Grid>
								</Box>
							)}

							{/* Filter & Sort */}
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									mb: 2,
								}}
							>
								<Box>
									{reviewFilter && (
										<Chip
											label={`${reviewFilter} sao`}
											onDelete={() => setReviewFilter(undefined)}
											color="primary"
											size="small"
										/>
									)}
								</Box>

								<Box sx={{ display: "flex", gap: 1 }}>
									<Button
										size="small"
										variant={reviewSort === "newest" ? "contained" : "outlined"}
										onClick={() => setReviewSort("newest")}
									>
										Mới nhất
									</Button>
									<Button
										size="small"
										variant={reviewSort === "helpful" ? "contained" : "outlined"}
										onClick={() => setReviewSort("helpful")}
									>
										Hữu ích
									</Button>
									<Button
										size="small"
										variant={reviewSort === "highest" ? "contained" : "outlined"}
										onClick={() => setReviewSort("highest")}
									>
										Cao nhất
									</Button>
								</Box>
							</Box>

							{/* Write Review Button */}
							{user && (
								<Box sx={{ mb: 3 }}>
									<Button
										variant="contained"
										color="primary"
										onClick={() => navigate("/my-reviews")}
										fullWidth
									>
										Viết đánh giá
									</Button>
								</Box>
							)}

							{/* Reviews List */}
							{reviewsLoading ? (
								<Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
									<CircularProgress />
								</Box>
							) : reviews.length === 0 ? (
								<Alert severity="info">
									{reviewFilter
										? `Chưa có đánh giá ${reviewFilter} sao`
										: "Chưa có đánh giá nào cho sản phẩm này"}
								</Alert>
							) : (
								<Box>
									{reviews.map((review) => (
										<Card
											key={review.id}
											variant="outlined"
											sx={{ mb: 2, ...interactiveCardSx }}
										>
											<CardContent>
												<Box
													sx={{
														display: "flex",
														alignItems: "flex-start",
														mb: 2,
													}}
												>
													<Box
														sx={{
															width: 48,
															height: 48,
															borderRadius: "50%",
															// Chữ trắng trên primary.main đạt 5.17:1; primary.light
															// chỉ làm nền đổ khối theo SPEC nên không dùng ở đây.
															bgcolor: "primary.main",
															display: "flex",
															alignItems: "center",
															justifyContent: "center",
															mr: 2,
															flexShrink: 0,
														}}
													>
														<Typography variant="h6" color="primary.contrastText">
															{review.userName.charAt(0).toUpperCase()}
														</Typography>
													</Box>

													<Box sx={{ flex: 1 }}>
														<Box
															sx={{
																display: "flex",
																alignItems: "center",
																gap: 1,
															}}
														>
															<Typography
																variant="subtitle1"
																fontWeight="bold"
															>
																{review.userName}
															</Typography>
															{review.isVerifiedPurchase && (
																<Chip
																	icon={<Verified />}
																	label="Đã mua hàng"
																	size="small"
																	color="primary"
																	variant="outlined"
																/>
															)}
														</Box>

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
																sx={ratingSx}
															/>
															<Typography
																variant="caption"
																color="text.secondary"
															>
																{new Date(
																	review.createdAt,
																).toLocaleDateString("vi-VN")}
															</Typography>
														</Box>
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
														sx={{ mb: 2 }}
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

												{review.images && review.images.length > 0 && (
													<Box
														sx={{
															display: "flex",
															gap: 1,
															mb: 2,
															flexWrap: "wrap",
														}}
													>
														{review.images.map((img, idx) => (
															<Box
																key={idx}
																component="img"
																src={img}
																alt={`Review image ${idx + 1}`}
																sx={{
																	width: 80,
																	height: 80,
																	objectFit: "cover",
																	borderRadius: 1,
																	cursor: "pointer",
																	transition:
																		"transform var(--transition-fast), box-shadow var(--transition-fast)",
																	"@media (prefers-reduced-motion: no-preference)":
																		{
																			"&:hover": {
																				transform: "scale(1.05)",
																				boxShadow: 2,
																			},
																		},
																}}
																onClick={() =>
																	window.open(img, "_blank")
																}
															/>
														))}
													</Box>
												)}

												{review.adminResponse && (
													<Alert severity="info" sx={{ mt: 2 }}>
														<Typography variant="subtitle2" fontWeight="bold">
															Phản hồi từ Shop:
														</Typography>
														<Typography variant="body2">
															{review.adminResponse}
														</Typography>
													</Alert>
												)}

												<Box sx={{ display: "flex", gap: 1, mt: 2 }}>
													<Button
														size="small"
														startIcon={<ThumbUp />}
														onClick={() =>
															handleLikeReview(review.id, "like")
														}
													>
														Hữu ích ({review.likeCount})
													</Button>
												</Box>
											</CardContent>
										</Card>
									))}

									{/* Pagination */}
									{reviewTotalPages > 1 && (
										<Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
											<Button
												disabled={reviewPage === 1}
												onClick={() => setReviewPage((p) => p - 1)}
												sx={{ mr: 1 }}
											>
												Trước
											</Button>
											<Typography sx={{ mx: 2, alignSelf: "center" }}>
												Trang {reviewPage} / {reviewTotalPages}
											</Typography>
											<Button
												disabled={reviewPage === reviewTotalPages}
												onClick={() => setReviewPage((p) => p + 1)}
												sx={{ ml: 1 }}
											>
												Sau
											</Button>
										</Box>
									)}
								</Box>
							)}
						</TabPanel>
					</Paper>
				</Box>
			</Container>
		</Layout>
	);
};

export default ProductDetailPage;
