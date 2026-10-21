import React, { useState, useEffect, useCallback } from "react";
import {
	Grid,
	Typography,
	Box,
	Card,
	CardContent,
	List,
	ListItem,
	ListItemText,
	ListItemAvatar,
	Avatar,
	Chip,
	LinearProgress,
	Divider,
	IconButton,
	CircularProgress,
} from "@mui/material";
import {
	TrendingUp,
	ShoppingCart,
	People,
	Inventory,
	AttachMoney,
	TrendingDown,
	MoreVert,
	CalendarToday,
	Assessment,
	Notifications,
	ViewCarousel,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { tokens } from "../../theme/tokens";
import { laptopService } from "../../services/laptopService";
import { userService } from "../../services/userService";
import { orderService } from "../../services/orderService";
import { bannerService } from "../../services/bannerService";

// Interfaces for type safety
interface DashboardStats {
	totalRevenue: number;
	totalOrders: number;
	totalCustomers: number;
	totalProducts: number;
	totalBanners: number;
}

interface OrderItem {
	id: string;
	customer: string;
	total: number;
	status: string;
}

// Raw order from API might have different structure
interface RawOrderItem {
	id?: string;
	_id?: string;
	customer?: string;
	customerName?: string;
	userName?: string;
	total?: number;
	totalAmount?: number;
	amount?: number;
	status?: string;
}

interface StatsCardProps {
	title: string;
	value: string | number;
	icon: React.ReactNode;
	change?: string;
	changeType?: "increase" | "decrease";
	color?: "primary" | "secondary" | "success" | "warning" | "error";
}

const StatsCard: React.FC<StatsCardProps> = ({ title, value, icon, change, changeType, color = "primary" }) => {
	// Ánh xạ màu thẻ thống kê → token (SPEC hợp nhất giao diện, mục 3.3):
	// primary giữ gradient thương hiệu chính thức tokens.gradients.primary
	// (đúng hai stop của gradient cũ); bốn gradient trang trí cũ không
	// thuộc thang token và lệch ngữ nghĩa (success lại là cyan, warning là
	// hồng/vàng) nên ánh xạ về nền đặc semantic main tương ứng — chữ trắng
	// trên mọi main đều đạt AA ≥ 4.83:1; chiều tăng/giảm phân biệt bằng icon
	// TrendingUp/TrendingDown + dấu +/− trong chuỗi change, không chỉ bằng màu.
	const backgrounds = {
		primary: tokens.gradients.primary,
		success: tokens.colors.success.main,
		warning: tokens.colors.warning.main,
		error: tokens.colors.error.main,
		secondary: tokens.colors.secondary.main,
	};

	return (
		<Card
			elevation={8}
			sx={{
				height: "100%",
				background: backgrounds[color],
				color: tokens.colors.common.white,
				position: "relative",
				overflow: "hidden",
				transition: "all 0.3s ease-in-out",
				"&:hover": {
					transform: "translateY(-4px)",
					boxShadow: "0 12px 20px rgba(0,0,0,0.15)",
				},
				"&::before": {
					content: '""',
					position: "absolute",
					top: 0,
					right: 0,
					width: "40%",
					height: "100%",
					background: "rgba(255,255,255,0.1)",
					transform: "skew(20deg)",
					transformOrigin: "top right",
				},
			}}
		>
			<CardContent sx={{ position: "relative", zIndex: 1, p: 3 }}>
				<Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", mb: 2 }}>
					<Box sx={{ flex: 1 }}>
						<Typography
							color="rgba(255,255,255,0.9)"
							gutterBottom
							variant="body2"
							sx={{ fontWeight: 500, fontSize: "0.875rem" }}
						>
							{title}
						</Typography>
						<Typography
							variant="h4"
							component="h2"
							sx={{
								fontWeight: 800,
								mb: 1,
								fontSize: { xs: "1.75rem", md: "2.125rem" },
							}}
						>
							{value}
						</Typography>
						{change && (
							<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
								{changeType === "increase" ? (
									<TrendingUp sx={{ fontSize: 18, color: tokens.colors.common.white }} />
								) : (
									<TrendingDown sx={{ fontSize: 18, color: tokens.colors.common.white }} />
								)}
								<Typography
									variant="body2"
									sx={{
										color: tokens.colors.common.white,
										fontWeight: 700,
										fontSize: "0.875rem",
									}}
								>
									{change} từ tháng trước
								</Typography>
							</Box>
						)}
					</Box>
					<Box
						sx={{
							background: "rgba(255,255,255,0.2)",
							borderRadius: "16px",
							p: 2,
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							backdropFilter: "blur(10px)",
						}}
					>
						{React.cloneElement(icon as React.ReactElement, {
							sx: { fontSize: 36, color: "rgba(255,255,255,0.95)" },
						})}
					</Box>
				</Box>
			</CardContent>
		</Card>
	);
};

const AdminDashboard: React.FC = () => {
	const [loading, setLoading] = useState(true);
	const [stats, setStats] = useState<DashboardStats>({
		totalRevenue: 0,
		totalOrders: 0,
		totalCustomers: 0,
		totalProducts: 0,
		totalBanners: 0,
	});
	const [recentOrders, setRecentOrders] = useState<OrderItem[]>([]);
	const [banners, setBanners] = useState<any[]>([]);

	const fetchDashboardData = useCallback(async () => {
		try {
			setLoading(true);

			// Fetch products with proper pagination
			const productsResponse = await laptopService.getAllLaptops({
				page: 1,
				limit: 12,
			});
			console.log("Products response:", productsResponse);
			console.log("Products count:", productsResponse.pagination?.total);
			console.log("Products array length:", productsResponse.products?.length);

			// Fetch users
			const usersResponse = await userService.getAllUsers({ limit: 1000 });
			console.log("Users response:", usersResponse);

			// Fetch banners
			const bannersResponse = await bannerService.getAllBanners();
			console.log("Banners response:", bannersResponse);
			setBanners(bannersResponse.data?.items || []);

			// Fetch orders (if available)
			try {
				const ordersResponse = await orderService.getAllOrders({ limit: 1000 });
				console.log("Orders response:", ordersResponse);

				const newStats = {
					totalProducts: productsResponse.pagination?.total || productsResponse.products?.length || 0,
					totalCustomers: (usersResponse as any).total || 0,
					totalOrders: ordersResponse.orders?.length || 0,
					totalRevenue:
						ordersResponse.orders?.reduce((sum: number, order: any) => sum + (order.total || 0), 0) ||
						0,
					totalBanners: bannersResponse.data?.items?.length || 0,
				};

				console.log("Setting stats:", newStats);
				setStats(newStats);

				// Set recent orders with proper filtering and mapping
				const processedOrders: OrderItem[] = (ordersResponse.orders || [])
					.filter((order: RawOrderItem) => order && (order.id || order._id)) // Filter valid orders
					.slice(0, 5)
					.map(
						(order: RawOrderItem): OrderItem => ({
							id: order.id || order._id || Math.random().toString(),
							customer: order.customer || order.customerName || order.userName || "Không xác định",
							total: order.total || order.totalAmount || order.amount || 0,
							status: order.status || "pending",
						}),
					);

				setRecentOrders(processedOrders);
			} catch (orderError) {
				console.log("Orders not available, using mock data");
				// Fallback for orders if not available
				setStats({
					totalProducts: productsResponse.pagination?.total || productsResponse.products?.length || 0,
					totalCustomers: (usersResponse as any).total || 0,
					totalOrders: 1234, // Mock data
					totalRevenue: 1250000000, // Mock data
					totalBanners: bannersResponse.data?.items?.length || 0,
				});
			}
		} catch (error) {
			console.error("Error fetching dashboard data:", error);
			console.log("Using fallback mock data due to error");
			// Fallback to mock data on error
			setStats({
				totalRevenue: 1250000000,
				totalOrders: 1234,
				totalCustomers: 5678,
				totalProducts: 89,
				totalBanners: 0,
			});
		} finally {
			console.log("Setting loading to false");
			setLoading(false);
		}
	}, []); // Remove banners from dependency array

	useEffect(() => {
		fetchDashboardData();
	}, [fetchDashboardData]);

	// Mock data for recent orders if not available from API
	const mockRecentOrders: OrderItem[] = [
		{ id: "1", customer: "Nguyễn Văn A", total: 25000000, status: "pending" },
		{ id: "2", customer: "Trần Thị B", total: 18000000, status: "confirmed" },
		{ id: "3", customer: "Lê Văn C", total: 32000000, status: "shipping" },
		{ id: "4", customer: "Phạm Thị D", total: 15000000, status: "delivered" },
		{ id: "5", customer: "Hoàng Văn E", total: 28000000, status: "cancelled" },
	];

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
			minimumFractionDigits: 0,
		}).format(price);
	};

	const getStatusChip = (status: string) => {
		const statusConfig = {
			pending: { label: "Chờ xử lý", color: "warning" as const },
			confirmed: { label: "Đã xác nhận", color: "info" as const },
			shipping: { label: "Đang giao", color: "primary" as const },
			delivered: { label: "Đã giao", color: "success" as const },
			cancelled: { label: "Đã hủy", color: "error" as const },
		};

		const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
		return <Chip label={config.label} color={config.color} size="small" />;
	};

	const displayRecentOrders = (
		recentOrders && recentOrders.length > 0
			? recentOrders.filter((order) => order && order.id) // Filter out null/undefined orders
			: mockRecentOrders
	).slice(0, 5); // Limit to 5 items

	if (loading) {
		return (
			<AdminLayout>
				<Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
					<CircularProgress size={60} />
				</Box>
			</AdminLayout>
		);
	}

	return (
		<AdminLayout>
			{/* Header Section */}
			<Box sx={{ mb: 4 }}>
				<Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
					<Typography
						variant="h4"
						component="h1"
						sx={{
							fontWeight: 800,
							color: "text.primary",
							fontSize: { xs: "1.5rem", md: "2.125rem" },
						}}
					>
						📊 Dashboard
					</Typography>
					<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
						<IconButton
							sx={{ backgroundColor: tokens.colors.surface.variant, "&:hover": { backgroundColor: tokens.colors.divider } }}
						>
							<CalendarToday />
						</IconButton>
						<IconButton
							sx={{ backgroundColor: tokens.colors.surface.variant, "&:hover": { backgroundColor: tokens.colors.divider } }}
						>
							<Assessment />
						</IconButton>
						<IconButton
							sx={{ backgroundColor: tokens.colors.surface.variant, "&:hover": { backgroundColor: tokens.colors.divider } }}
						>
							<Notifications />
						</IconButton>
					</Box>
				</Box>
				<Typography variant="body1" color="text.secondary" sx={{ fontWeight: 500 }}>
					Tổng quan hoạt động kinh doanh hôm nay
				</Typography>
			</Box>

			<Grid container spacing={3}>
				{/* Stats Cards */}
				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Tổng doanh thu"
						value={formatPrice(stats.totalRevenue)}
						icon={<AttachMoney />}
						change="+12.5%"
						changeType="increase"
						color="success"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Đơn hàng"
						value={stats.totalOrders.toLocaleString()}
						icon={<ShoppingCart />}
						change="+8.2%"
						changeType="increase"
						color="primary"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Khách hàng"
						value={stats.totalCustomers.toLocaleString()}
						icon={<People />}
						change="+15.3%"
						changeType="increase"
						color="warning"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Sản phẩm"
						value={stats.totalProducts.toLocaleString()}
						icon={<Inventory />}
						change="+3.1%"
						changeType="increase"
						color="error"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Banner"
						value={stats.totalBanners.toLocaleString()}
						icon={<ViewCarousel />}
						change="+5.0%"
						changeType="increase"
						color="secondary"
					/>
				</Grid>

				{/* Recent Orders */}
				<Grid item xs={12} lg={6}>
					<Card
						elevation={4}
						sx={{
							height: "100%",
							background: `linear-gradient(135deg, ${tokens.colors.background.paper} 0%, ${tokens.colors.background.default} 100%)`,
							border: "1px solid rgba(0,0,0,0.05)",
						}}
					>
						<CardContent sx={{ p: 3 }}>
							<Box
								sx={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									mb: 3,
								}}
							>
								<Typography
									variant="h6"
									component="h3"
									sx={{ fontWeight: 700, color: "text.primary" }}
								>
									🛍️ Đơn hàng gần đây
								</Typography>
								<IconButton size="small">
									<MoreVert />
								</IconButton>
							</Box>
							<List sx={{ p: 0 }}>
								{displayRecentOrders.map((order, index) => (
									<React.Fragment key={order.id}>
										<ListItem
											sx={{
												px: 0,
												py: 2,
												"&:hover": {
													backgroundColor: "rgba(0,0,0,0.02)",
													borderRadius: 1,
												},
											}}
										>
											<ListItemAvatar>
												<Avatar
													sx={{
														bgcolor: "primary.main",
														width: 48,
														height: 48,
														fontWeight: 700,
													}}
												>
													{order.customer?.charAt(0) || "N"}
												</Avatar>
											</ListItemAvatar>
											<ListItemText
												primary={
													<Box
														sx={{
															display: "flex",
															alignItems: "center",
															gap: 2,
														}}
													>
														<Typography
															variant="subtitle1"
															sx={{ fontWeight: 600, color: "text.primary" }}
														>
															{order.customer || "Không xác định"}
														</Typography>
														{getStatusChip(order.status || "pending")}
													</Box>
												}
												secondary={
													<Box
														sx={{
															display: "flex",
															alignItems: "center",
															gap: 2,
															mt: 0.5,
														}}
													>
														<Typography
															variant="body2"
															sx={{ fontWeight: 600, color: "success.main" }}
														>
															{formatPrice(order.total || 0)}
														</Typography>
														<Typography
															variant="caption"
															sx={{ color: "text.secondary" }}
														>
															• Đơn hàng #{order.id || "N/A"}
														</Typography>
													</Box>
												}
											/>
										</ListItem>
										{index < displayRecentOrders.length - 1 && (
											<Divider variant="inset" component="li" sx={{ ml: 8 }} />
										)}
									</React.Fragment>
								))}
							</List>
						</CardContent>
					</Card>
				</Grid>

				{/* Banner Management */}
				<Grid item xs={12} lg={3}>
					<Card
						elevation={4}
						sx={{
							height: "100%",
							background: tokens.colors.secondary.main,
							color: tokens.colors.common.white,
						}}
					>
						<CardContent sx={{ p: 3 }}>
							<Typography variant="h6" component="h3" sx={{ fontWeight: 700, mb: 3 }}>
								🎯 Banner quản lý
							</Typography>

							<Box sx={{ mb: 3 }}>
								<Typography variant="body2" sx={{ opacity: 0.9, mb: 2 }}>
									Tổng số banner: {stats.totalBanners}
								</Typography>
								<Typography variant="body2" sx={{ opacity: 0.9, mb: 2 }}>
									Banner hoạt động: {banners.filter((b) => b.isActive).length}
								</Typography>
								<Typography variant="body2" sx={{ opacity: 0.9, mb: 2 }}>
									Banner không hoạt động: {banners.filter((b) => !b.isActive).length}
								</Typography>
							</Box>

							{banners.length > 0 && (
								<Box>
									<Typography variant="body2" sx={{ opacity: 0.9, mb: 1 }}>
										Banner mới nhất:
									</Typography>
									<Typography variant="body1" sx={{ fontWeight: 600 }}>
										{banners[0]?.title || "Chưa có banner"}
									</Typography>
								</Box>
							)}
						</CardContent>
					</Card>
				</Grid>

				{/* Quick Stats */}
				<Grid item xs={12} lg={3}>
					<Card
						elevation={4}
						sx={{
							height: "100%",
							background: tokens.gradients.primary,
							color: tokens.colors.common.white,
						}}
					>
						<CardContent sx={{ p: 3 }}>
							<Typography variant="h6" component="h3" sx={{ fontWeight: 700, mb: 3 }}>
								⚡ Thống kê nhanh
							</Typography>

							<Box sx={{ mb: 3 }}>
								<Box
									sx={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
										mb: 1,
									}}
								>
									<Typography variant="body2" sx={{ opacity: 0.9 }}>
										Tỷ lệ hoàn thành đơn hàng
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										85%
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={85}
									sx={{
										height: 6,
										borderRadius: 3,
										backgroundColor: "rgba(255,255,255,0.2)",
										"& .MuiLinearProgress-bar": {
											backgroundColor: tokens.colors.success.light,
										},
									}}
								/>
							</Box>

							<Box sx={{ mb: 3 }}>
								<Box
									sx={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
										mb: 1,
									}}
								>
									<Typography variant="body2" sx={{ opacity: 0.9 }}>
										Mục tiêu doanh thu tháng
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										72%
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={72}
									sx={{
										height: 6,
										borderRadius: 3,
										backgroundColor: "rgba(255,255,255,0.2)",
										"& .MuiLinearProgress-bar": {
											backgroundColor: tokens.colors.warning.light,
										},
									}}
								/>
							</Box>

							<Box>
								<Box
									sx={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
										mb: 1,
									}}
								>
									<Typography variant="body2" sx={{ opacity: 0.9 }}>
										Đánh giá khách hàng
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										4.8/5
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={96}
									sx={{
										height: 6,
										borderRadius: 3,
										backgroundColor: "rgba(255,255,255,0.2)",
										"& .MuiLinearProgress-bar": {
											backgroundColor: tokens.colors.info.light,
										},
									}}
								/>
							</Box>
						</CardContent>
					</Card>
				</Grid>
			</Grid>
		</AdminLayout>
	);
};

export default AdminDashboard;
