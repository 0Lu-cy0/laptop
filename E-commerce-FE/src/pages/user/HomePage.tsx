import React, { useEffect, useRef, useState } from "react";
import { Row, Col, Pagination, Card, Spin, Alert, Typography, Button, Divider } from "antd";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
	TrendingUp,
	Shield,
	Bolt,
	WorkspacePremium,
	GridView,
	ViewList,
	FilterList,
	SearchOff,
} from "@mui/icons-material";
import Layout from "../../components/layout/Layout";
import LaptopCard from "../../components/user/LaptopCard";
import LaptopFilters from "../../components/user/LaptopFilters";
import BannerCarousel from "../../components/user/BannerCarousel";
import { useLaptops } from "../../hooks/useLaptops";
import { useLocation, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

const { Title, Text } = Typography;


const withAlpha = (hex: string, alpha: number): string => {
	const h = hex.replace("#", "");
	const r = parseInt(h.substring(0, 2), 16);
	const g = parseInt(h.substring(2, 4), 16);
	const b = parseInt(h.substring(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const PageWrapper = styled.div`
	background: ${tokens.colors.background.default};
	min-height: 100vh;
`;

const HeroSection = styled.div`
	position: relative;
	overflow: hidden;

	&::after {
		content: "";
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		height: 150px;
		background: linear-gradient(to top, ${tokens.colors.background.default} 0%, transparent 100%);
		pointer-events: none;
		z-index: 1;
	}
`;

const FeatureSection = styled.section`
	padding: 100px 0;
	background: linear-gradient(
		180deg,
		${tokens.colors.background.default} 0%,
		${tokens.colors.background.paper} 100%
	);
	position: relative;
`;

const FeatureCard = styled(motion.div)`
	background: ${tokens.colors.background.paper};
	border-radius: ${tokens.radius.xl}px;
	padding: 40px 28px;
	box-shadow: ${tokens.shadows.md};
	border: 1px solid ${withAlpha(tokens.colors.primary.main, 0.12)};
	text-align: center;
	height: 100%;
	transition: box-shadow ${tokens.transitions.css.normal}, border-color ${tokens.transitions.css.normal};

	&:hover {
		box-shadow: ${tokens.shadows.xl};
		border-color: ${withAlpha(tokens.colors.primary.main, 0.35)};
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

const IconWrapper = styled.div<{ gradient: string }>`
	width: 80px;
	height: 80px;
	margin: 0 auto 28px;
	background: ${(props) => props.gradient};
	border-radius: ${tokens.radius.xl}px;
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: ${tokens.shadows.lg};
	transition: transform ${tokens.transitions.css.normal};

	&:hover {
		transform: rotate(6deg) scale(1.06);
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;

		&:hover {
			transform: none;
		}
	}
`;

const ProductsSection = styled.section`
	background: ${tokens.colors.background.paper};
	padding: 80px 0 100px;
`;

const SectionHeader = styled.div`
	text-align: center;
	margin-bottom: 70px;
	position: relative;
`;

const FilterSidebar = styled(motion.div)`
	background: ${tokens.colors.background.paper};
	border-radius: ${tokens.radius.xl}px;
	box-shadow: ${tokens.shadows.md};
	border: 1px solid ${tokens.colors.divider};
	overflow: hidden;
	position: sticky;
	top: 100px;
`;

const FilterHeader = styled.div`
	background: ${tokens.gradients.primary};
	padding: 32px 28px;
	color: ${tokens.colors.common.white};
`;

const ProductsHeader = styled(motion.div)`
	background: ${tokens.colors.background.paper};
	border-radius: ${tokens.radius.xl}px;
	padding: 24px 32px;
	margin-bottom: 32px;
	box-shadow: ${tokens.shadows.sm};
	border: 1px solid ${tokens.colors.divider};
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 16px;
`;

const ViewToggle = styled.div`
	display: flex;
	gap: 8px;
	background: ${tokens.colors.background.default};
	padding: 4px;
	border-radius: ${tokens.radius.lg}px;
`;

const ViewButton = styled.button<{ active?: boolean }>`
	background: ${(props) => (props.active ? tokens.colors.background.paper : "transparent")};
	border: none;
	border-radius: ${tokens.radius.md}px;
	padding: 10px 14px;
	cursor: pointer;
	transition: all ${tokens.transitions.css.normal};
	display: flex;
	align-items: center;
	justify-content: center;
	color: ${(props) => (props.active ? tokens.colors.primary.main : tokens.colors.text.secondary)};
	box-shadow: ${(props) => (props.active ? tokens.shadows.sm : "none")};

	&:hover {
		background: ${tokens.colors.background.paper};
		color: ${tokens.colors.primary.main};
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

const StatsInfo = styled.div`
	display: flex;
	align-items: center;
	gap: 16px;
	color: ${tokens.colors.text.primary};
	font-weight: ${tokens.typography.fontWeight.medium};
`;

const PaginationWrapper = styled(motion.div)`
	display: flex;
	justify-content: center;
	margin-top: 80px;

	.ant-pagination {
		background: ${tokens.colors.background.paper};
		padding: 16px 32px;
		border-radius: ${tokens.radius.full}px;
		box-shadow: ${tokens.shadows.md};
	}
`;

const HomePage: React.FC = () => {
	const shouldReduceMotion = useReducedMotion();
	const duration = (seconds: number) => (shouldReduceMotion ? 0 : seconds);
	const [searchParams, setSearchParams] = useSearchParams();
	const location = useLocation();
	const lastScrollNonce = useRef(0);
	const didInitialScroll = useRef(false);

	useEffect(() => {
		const next = {
			page: 1,
			limit: 12,
			categoryId: searchParams.get("category") || "",
			brandId: searchParams.get("brand") || "",
			search: searchParams.get("search") || "",
			sortBy: searchParams.get("sortBy") || "createdAt",
			sortOrder: searchParams.get("sortOrder") || "DESC",
			minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
			maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
		};
		setFilters((prev) => {
			const prevComparable = { ...prev, page: 1 };
			return JSON.stringify(prevComparable) === JSON.stringify(next) ? prev : next;
		});
	}, [searchParams]);

	useEffect(() => {
		const nonce = (location.state as { scrollToProducts?: number } | null)?.scrollToProducts ?? 0;
		const wantScroll =
			(nonce !== 0 && nonce !== lastScrollNonce.current) ||
			(location.pathname === "/products" && !didInitialScroll.current);
		if (!wantScroll) return;
		if (nonce !== 0) lastScrollNonce.current = nonce;
		didInitialScroll.current = true;
		const timer = setTimeout(() => {
			document.getElementById("products-section")?.scrollIntoView({ behavior: "auto" });
		}, 80);
		return () => clearTimeout(timer);
	}, [location]);
	const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
	const [showFilters, setShowFilters] = useState(true);
	const [filters, setFilters] = useState({
		page: 1,
		limit: 12,
		categoryId: searchParams.get("category") || "",
		brandId: searchParams.get("brand") || "",
		search: searchParams.get("search") || "",
		sortBy: searchParams.get("sortBy") || "createdAt",
		sortOrder: searchParams.get("sortOrder") || "DESC",
		minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
		maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
	});

	const { laptops, loading, error, totalPages, total } = useLaptops(filters);

	const handleFiltersChange = (newFilters: any) => {
		const updatedFilters = { ...filters, ...newFilters, page: 1 };
		setFilters(updatedFilters);

		// Ghi URL bằng đúng tên tham số mà effect đồng bộ phía trên đọc vào
		// (category/brand) — ghi categoryId/brandId như trước sẽ bị chính
		// effect đó xoá ngay khi URL thay đổi.
		const urlKeys: Record<string, string> = { categoryId: "category", brandId: "brand" };
		const params = new URLSearchParams();
		Object.entries(updatedFilters).forEach(([key, value]) => {
			if (value && key !== "page" && key !== "limit") {
				params.set(urlKeys[key] || key, String(value));
			}
		});
		setSearchParams(params);
	};

	const handlePageChange = (event: React.ChangeEvent<unknown>, page: number) => {
		setFilters({ ...filters, page });
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	if (error) {
		return (
			<Layout>
				<div style={{ padding: "24px", maxWidth: "1200px", margin: "0 auto" }}>
					<Alert message={error} type="error" showIcon />
				</div>
			</Layout>
		);
	}

	return (
		<Layout>
			<PageWrapper>
				<HeroSection>
					<BannerCarousel />
				</HeroSection>

				<FeatureSection>
					<div style={{ maxWidth: "1400px", margin: "0 auto", padding: "0 24px" }}>
						<SectionHeader>
							<motion.div
								initial={{ opacity: 0, y: 30 }}
								whileInView={{ opacity: 1, y: 0 }}
								viewport={{ once: true }}
								transition={{ duration: duration(0.6) }}
							>
								<Title
									level={2}
									style={{
										fontSize: "3rem",
										fontWeight: tokens.typography.fontWeight.bold,
										background: tokens.gradients.primary,
										WebkitBackgroundClip: "text",
										WebkitTextFillColor: "transparent",
										marginBottom: "16px",
										letterSpacing: "-0.5px",
									}}
								>
									Tại Sao Chọn Chúng Tôi?
								</Title>
								<Text
									style={{
										fontSize: "18px",
										color: tokens.colors.text.secondary,
										display: "block",
									}}
								>
									Trải nghiệm mua sắm laptop đỉnh cao với dịch vụ hoàn hảo
								</Text>
							</motion.div>
						</SectionHeader>

						<Row gutter={[32, 32]}>
							{[
								{
									icon: TrendingUp,
									gradient: `linear-gradient(135deg, ${tokens.colors.primary.main} 0%, ${tokens.colors.primary.dark} 100%)`,
									title: "Sản Phẩm Chính Hãng",
									desc: "100% sản phẩm chính hãng từ các thương hiệu uy tín hàng đầu",
									delay: 0.1,
								},
								{
									icon: Shield,
									gradient: `linear-gradient(135deg, ${tokens.colors.secondary.main} 0%, ${tokens.colors.secondary.dark} 100%)`,
									title: "Bảo Hành Tận Tâm",
									desc: "Bảo hành chính hãng, hỗ trợ đổi trả trong 30 ngày đầu",
									delay: 0.2,
								},
								{
									icon: Bolt,
									gradient: `linear-gradient(135deg, ${tokens.colors.info.main} 0%, ${tokens.colors.info.dark} 100%)`,
									title: "Giao Hàng Nhanh",
									desc: "Giao hàng siêu tốc trong 24h, miễn phí toàn quốc",
									delay: 0.3,
								},
								{
									icon: WorkspacePremium,
									gradient: `linear-gradient(135deg, ${tokens.colors.accent.main} 0%, ${tokens.colors.warning.main} 100%)`,
									title: "Giá Tốt Nhất",
									desc: "Cam kết giá cạnh tranh, nhiều ưu đãi hấp dẫn",
									delay: 0.4,
								},
							].map((feature, index) => (
								<Col xs={24} sm={12} lg={6} key={index}>
									<FeatureCard
										initial={{ opacity: 0, y: 40 }}
										whileInView={{ opacity: 1, y: 0 }}
										viewport={{ once: true }}
										whileHover={shouldReduceMotion ? undefined : { y: -8 }}
										transition={{ duration: duration(0.5), delay: duration(feature.delay) }}
									>
										<IconWrapper gradient={feature.gradient}>
											<feature.icon
												sx={{ fontSize: 36, color: tokens.colors.common.white }}
												aria-hidden
											/>
										</IconWrapper>
										<Title
											level={4}
											style={{
												marginBottom: "14px",
												fontSize: "19px",
												fontWeight: tokens.typography.fontWeight.bold,
											}}
										>
											{feature.title}
										</Title>
										<Text
											style={{
												color: tokens.colors.text.secondary,
												fontSize: "15px",
												lineHeight: "1.7",
											}}
										>
											{feature.desc}
										</Text>
									</FeatureCard>
								</Col>
							))}
						</Row>
					</div>
				</FeatureSection>

				<ProductsSection id="products-section" style={{ scrollMarginTop: "76px" }}>
					<div style={{ maxWidth: "1600px", margin: "0 auto", padding: "0 24px" }}>
						<SectionHeader>
							<motion.div
								initial={{ opacity: 0, y: 30 }}
								whileInView={{ opacity: 1, y: 0 }}
								viewport={{ once: true }}
								transition={{ duration: duration(0.6) }}
							>
								<Title
									level={2}
									style={{
										fontSize: "3rem",
										fontWeight: tokens.typography.fontWeight.bold,
										background: tokens.gradients.primary,
										WebkitBackgroundClip: "text",
										WebkitTextFillColor: "transparent",
										marginBottom: "16px",
										letterSpacing: "-0.5px",
									}}
								>
									Khám Phá Sản Phẩm
								</Title>
								<Text
									style={{
										fontSize: "18px",
										color: tokens.colors.text.secondary,
										display: "block",
									}}
								>
									Tuyển chọn những laptop cao cấp với cấu hình mạnh mẽ nhất
								</Text>
							</motion.div>
						</SectionHeader>

						<Row gutter={[40, 40]}>
							<AnimatePresence>
								{showFilters && (
									<Col xs={24} lg={6} xl={5}>
										<FilterSidebar
											initial={{ opacity: 0, x: -40 }}
											animate={{ opacity: 1, x: 0 }}
											exit={{ opacity: 0, x: -40 }}
											transition={{ duration: duration(0.4) }}
										>
											<FilterHeader>
												<Title
													level={4}
													style={{
														color: tokens.colors.common.white,
														margin: 0,
														fontSize: "20px",
														fontWeight: tokens.typography.fontWeight.bold,
														display: "flex",
														alignItems: "center",
														gap: "12px",
													}}
												>
													<FilterList sx={{ fontSize: 22 }} aria-hidden />
													Bộ Lọc
												</Title>
											</FilterHeader>
											<div style={{ padding: "32px 24px" }}>
												<LaptopFilters
													filters={filters}
													onFiltersChange={handleFiltersChange}
												/>
											</div>
										</FilterSidebar>
									</Col>
								)}
							</AnimatePresence>

							<Col xs={24} lg={showFilters ? 18 : 24} xl={showFilters ? 19 : 24}>
								<motion.div layout transition={{ duration: duration(0.4) }}>
									{loading ? (
										<motion.div
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											style={{
												display: "flex",
												flexDirection: "column",
												justifyContent: "center",
												alignItems: "center",
												minHeight: "600px",
												background: tokens.colors.background.paper,
												borderRadius: `${tokens.radius.xl}px`,
												boxShadow: tokens.shadows.md,
											}}
										>
											<Spin size="large" />
											<Text
												style={{
													marginTop: "24px",
													fontSize: "17px",
													color: tokens.colors.text.secondary,
													fontWeight: tokens.typography.fontWeight.medium,
												}}
											>
												Đang tải sản phẩm...
											</Text>
										</motion.div>
									) : laptops.length === 0 ? (
										<motion.div
											initial={{ opacity: 0, scale: 0.95 }}
											animate={{ opacity: 1, scale: 1 }}
											transition={{ duration: duration(0.4) }}
										>
											<Card
												style={{
													textAlign: "center",
													padding: "120px 40px",
													borderRadius: `${tokens.radius.xl}px`,
													boxShadow: tokens.shadows.md,
													border: "none",
													background: tokens.colors.background.paper,
												}}
											>
												<div
													style={{
														width: "120px",
														height: "120px",
														margin: "0 auto 32px",
														borderRadius: `${tokens.radius.full}px`,
														background: tokens.colors.primary.bg,
														display: "flex",
														alignItems: "center",
														justifyContent: "center",
													}}
												>
													<SearchOff
														sx={{ fontSize: 56, color: tokens.colors.primary.main }}
														aria-hidden
													/>
												</div>
												<Title
													level={3}
													style={{
														color: tokens.colors.text.primary,
														marginBottom: "16px",
														fontWeight: tokens.typography.fontWeight.bold,
													}}
												>
													Không tìm thấy sản phẩm
												</Title>
												<Text
													style={{
														color: tokens.colors.text.secondary,
														fontSize: "16px",
														display: "block",
													}}
												>
													Vui lòng thử thay đổi bộ lọc hoặc từ khóa tìm kiếm
												</Text>
											</Card>
										</motion.div>
									) : (
										<>
											<ProductsHeader
												initial={{ opacity: 0, y: 20 }}
												animate={{ opacity: 1, y: 0 }}
												transition={{ duration: duration(0.5) }}
											>
												<StatsInfo>
													<Button
														icon={<FilterList sx={{ fontSize: 18 }} aria-hidden />}
														onClick={() => setShowFilters(!showFilters)}
														style={{
															borderRadius: `${tokens.radius.lg}px`,
															height: "44px",
															padding: "0 20px",
															display: "flex",
															alignItems: "center",
															gap: "8px",
															border: `1px solid ${tokens.colors.divider}`,
															fontWeight: tokens.typography.fontWeight.medium,
														}}
													>
														{showFilters ? "Ẩn bộ lọc" : "Hiện bộ lọc"}
													</Button>
													<Divider
														type="vertical"
														style={{ height: "32px", borderColor: tokens.colors.divider }}
													/>
													<div>
														<Text
															strong
															style={{
																fontSize: "16px",
																color: tokens.colors.text.primary,
															}}
														>
															{laptops.length} sản phẩm
														</Text>
														<Text
															style={{
																color: tokens.colors.text.tertiary,
																fontSize: "14px",
																marginLeft: "8px",
															}}
														>
															• Trang {filters.page}/{totalPages}
														</Text>
													</div>
												</StatsInfo>

												<ViewToggle>
													<ViewButton
														active={viewMode === "grid"}
														onClick={() => setViewMode("grid")}
														title="Xem dạng lưới"
														aria-label="Xem dạng lưới"
													>
														<GridView sx={{ fontSize: 20 }} aria-hidden />
													</ViewButton>
													<ViewButton
														active={viewMode === "list"}
														onClick={() => setViewMode("list")}
														title="Xem dạng danh sách"
														aria-label="Xem dạng danh sách"
													>
														<ViewList sx={{ fontSize: 20 }} aria-hidden />
													</ViewButton>
												</ViewToggle>
											</ProductsHeader>

											<Row gutter={[24, 28]}>
												{laptops.map((laptop, index) => (
													<Col
														xs={24}
														sm={viewMode === "grid" ? 12 : 24}
														md={viewMode === "grid" ? 12 : 24}
														lg={
															viewMode === "grid"
																? showFilters
																	? 12
																	: 8
																: 24
														}
														xl={
															viewMode === "grid"
																? showFilters
																	? 8
																	: 6
																: 24
														}
														key={laptop.id}
													>
														<motion.div
															initial={{ opacity: 0, y: 30 }}
															whileInView={{ opacity: 1, y: 0 }}
															viewport={{ once: true, margin: "-40px" }}
															transition={{
																duration: duration(0.4),
																delay: duration(Math.min(index * 0.03, 0.5)),
															}}
															style={{ height: "100%" }}
														>
															<LaptopCard laptop={laptop} />
														</motion.div>
													</Col>
												))}
											</Row>

											{totalPages > 1 && (
												<PaginationWrapper
													initial={{ opacity: 0, y: 20 }}
													animate={{ opacity: 1, y: 0 }}
													transition={{ duration: duration(0.5), delay: duration(0.2) }}
												>
													<Pagination
														current={filters.page}
														total={total}
														pageSize={filters.limit}
														onChange={(page) =>
															handlePageChange({} as any, page)
														}
														showSizeChanger={false}
														showQuickJumper
														showTotal={(total, range) =>
															`${range[0]}-${range[1]} trên ${total} sản phẩm`
														}
													/>
												</PaginationWrapper>
											)}
										</>
									)}
								</motion.div>
							</Col>
						</Row>
					</div>
				</ProductsSection>
			</PageWrapper>
		</Layout>
	);
};

export default HomePage;
