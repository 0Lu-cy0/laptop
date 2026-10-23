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


interface DashboardStats {
	totalRevenue: number;
	totalOrders: number;
	totalCustomers: number;
	totalProducts: number;
	totalBanners: number;
	deliveredRate: number;
	cancelledRate: number;
	averageOrderValue: number;
}

interface OrderItem {
	id: string;
	customer: string;
	total: number;
	status: string;
}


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
		deliveredRate: 0,
		cancelledRate: 0,
		averageOrderValue: 0,
	});
	const [ordersError, setOrdersError] = useState<string | null>(null);
	const [recentOrders, setRecentOrders] = useState<OrderItem[]>([]);
	const [banners, setBanners] = useState<any[]>([]);

	const fetchDashboardData = useCallback(async () => {
		try {
			setLoading(true);

			
			const productsResponse = await laptopService.getAllLaptops({
				page: 1,
				limit: 12,
				includeAllStatuses: true,
			});

			
			const usersResponse = await userService.getAllUsers({ limit: 1000 });

			
			const bannersResponse = await bannerService.getAllBanners();
			setBanners(bannersResponse.data?.items || []);

			
			const baseStats = {
				totalProducts: productsResponse.pagination?.total || productsResponse.products?.length || 0,
				totalCustomers:
					(usersResponse as any).total ??
					(usersResponse as any).pagination?.total ??
					(usersResponse as any).users?.length ??
					0,
				totalBanners: bannersResponse.data?.items?.length || 0,
			};

			try {
				const ordersResponse = await orderService.getAllOrders({ limit: 1000 });
				const orders = ordersResponse.orders || [];
				// A11: doanh thu tính theo totalAmount (trường API thật trả) — trước đây
				// đọc order.total không tồn tại nên tổng luôn 0 ₫.
				const totalRevenue = orders.reduce(
					(sum: number, order: any) => sum + (order.totalAmount || 0),
					0,
				);
				const deliveredCount = orders.filter((o: any) => o.status === "DELIVERED").length;
				const cancelledCount = orders.filter((o: any) => o.status === "CANCELLED").length;
				const billableCount = orders.length - cancelledCount;

				setStats({
					...baseStats,
					totalOrders: orders.length,
					totalRevenue,
					deliveredRate: orders.length > 0 ? (deliveredCount / orders.length) * 100 : 0,
					cancelledRate: orders.length > 0 ? (cancelledCount / orders.length) * 100 : 0,
					averageOrderValue: billableCount > 0 ? totalRevenue / billableCount : 0,
				});
				setOrdersError(null);

				const processedOrders: OrderItem[] = orders
					.filter((order: RawOrderItem) => order && (order.id || order._id))
					.slice(0, 5)
					.map(
						(order: RawOrderItem): OrderItem => ({
							id: order.id || order._id || Math.random().toString(),
							customer:
								order.customer ||
								order.customerName ||
								(order as any).user?.fullName ||
								(order as any).customer?.fullName ||
								order.userName ||
								"Không xác định",
							total: order.totalAmount || order.total || order.amount || 0,
							status: order.status || "PENDING",
						}),
					);

				setRecentOrders(processedOrders);
			} catch (orderError: any) {
				// Không còn số liệu mẫu/số cứng: lỗi tải đơn thì để 0 và báo rõ trên UI.
				setStats({
					...baseStats,
					totalOrders: 0,
					totalRevenue: 0,
					deliveredRate: 0,
					cancelledRate: 0,
					averageOrderValue: 0,
				});
				setOrdersError(
					orderError?.response?.data?.message || "Không tải được dữ liệu đơn hàng",
				);
			}
		} catch (error) {
			console.error("Error fetching dashboard data:", error);
			setOrdersError("Không tải được dữ liệu tổng quan");
		} finally {
			setLoading(false);
		}
	}, []); 

	useEffect(() => {
		fetchDashboardData();
	}, [fetchDashboardData]);

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
			minimumFractionDigits: 0,
		}).format(price);
	};

	const getStatusChip = (status: string) => {
		const statusConfig = {
			PENDING: { label: "Chờ xử lý", color: "warning" as const },
			CONFIRMED: { label: "Đã xác nhận", color: "info" as const },
			PROCESSING: { label: "Đang xử lý", color: "info" as const },
			SHIPPED: { label: "Đang giao", color: "primary" as const },
			DELIVERED: { label: "Đã giao", color: "success" as const },
			CANCELLED: { label: "Đã hủy", color: "error" as const },
		};

		const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;
		return <Chip label={config.label} color={config.color} size="small" />;
	};

	const displayRecentOrders = recentOrders.filter((order) => order && order.id).slice(0, 5);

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

			{ordersError && (
				<Box
					role="alert"
					sx={{
						mb: 3,
						p: 2,
						borderRadius: 2,
						backgroundColor: tokens.colors.error.bg,
						color: tokens.colors.error.dark,
						fontWeight: 500,
					}}
				>
					{ordersError} — các chỉ số đơn hàng/doanh thu đang hiển thị 0. Kiểm tra kết nối rồi tải
					lại trang.
				</Box>
			)}

			<Grid container spacing={3}>
				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Tổng doanh thu"
						value={formatPrice(stats.totalRevenue)}
						icon={<AttachMoney />}
						color="success"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Đơn hàng"
						value={stats.totalOrders.toLocaleString()}
						icon={<ShoppingCart />}
						color="primary"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Khách hàng"
						value={stats.totalCustomers.toLocaleString()}
						icon={<People />}
						color="warning"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Sản phẩm"
						value={stats.totalProducts.toLocaleString()}
						icon={<Inventory />}
						color="error"
					/>
				</Grid>

				<Grid item xs={12} sm={6} lg={2.4}>
					<StatsCard
						title="Banner"
						value={stats.totalBanners.toLocaleString()}
						icon={<ViewCarousel />}
						color="secondary"
					/>
				</Grid>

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
								{displayRecentOrders.length === 0 && (
									<Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
										Chưa có đơn hàng nào.
									</Typography>
								)}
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
												secondaryTypographyProps={{ component: "div" }}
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
										Tỷ lệ đơn đã giao
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										{stats.deliveredRate.toFixed(1)}%
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={stats.deliveredRate}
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
										Tỷ lệ đơn bị hủy
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										{stats.cancelledRate.toFixed(1)}%
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={stats.cancelledRate}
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
										Giá trị đơn hàng trung bình
									</Typography>
									<Typography variant="body2" sx={{ fontWeight: 600 }}>
										{formatPrice(stats.averageOrderValue)}
									</Typography>
								</Box>
								<LinearProgress
									variant="determinate"
									value={stats.totalOrders > 0 ? 100 : 0}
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
