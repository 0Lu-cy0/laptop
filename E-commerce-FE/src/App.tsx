import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { CssBaseline } from "@mui/material";
import { ConfigProvider } from "antd";
import { Toaster } from "react-hot-toast";
import { theme } from "./theme/theme";
import { antdTheme } from "./theme/antdTheme";
import { colors } from "./theme/tokens";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { CartProvider } from "./contexts/CartContext";
import { WishlistProvider } from "./contexts/WishlistContext";
import HomePage from "./pages/user/HomePage";
import ProductDetailPage from "./pages/user/ProductDetailPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import CartPage from "./pages/user/CartPage";
import CheckoutPage from "./pages/user/CheckoutPage";
import OrderSuccessPage from "./pages/user/OrderSuccessPage";
import OrderFailedPage from "./pages/user/OrderFailedPage";
import OrdersPage from "./pages/user/OrdersPage";
import OrderDetailPage from "./pages/user/OrderDetailPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProfilePage from "./pages/user/ProfilePage";
import UpdateProfilePage from "./pages/user/UpdateProfilePage";
import AddressPage from "./pages/user/AddressPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminLaptopsPage from "./pages/admin/AdminLaptopsPage";
import AdminOrdersPage from "./pages/admin/AdminOrdersPage";
import AdminBannersPage from "./pages/admin/AdminBannersPage";
import AdminCategoriesPage from "./pages/admin/AdminCategoriesPage";
import AdminBrandsPage from "./pages/admin/AdminBrandsPage";
import AdminStoreLocationsPage from "./pages/admin/AdminStoreLocationsPage";
import AdminCouponsPage from "./pages/admin/AdminCouponsPage";
import AdminReviewsPage from "./pages/admin/AdminReviewsPage";
import AdminSecurityPage from "./pages/admin/AdminSecurityPage";
import MyReviewsPage from "./pages/user/MyReviewsPage";
import WishlistPage from "./pages/user/WishlistPage";
import StoresPage from "./pages/user/StoresPage";
import StepUpPage from "./pages/auth/StepUpPage";

interface ProtectedRouteProps {
	children: React.ReactNode;
	adminOnly?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, adminOnly = false }) => {
	const { user, loading } = useAuth();
	const location = useLocation();

	if (loading) {
		return <div>Loading...</div>;
	}

	if (!user) {
		return <Navigate to="/login" replace state={{ from: location }} />;
	}

	if (adminOnly && user.role !== "admin") {
		// H4/C10: không đá về "/" im lặng — hiện rõ lý do không có quyền truy cập.
		return (
			<div
				style={{
					minHeight: "60vh",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					gap: "12px",
					padding: "24px",
					textAlign: "center",
				}}
			>
				<h2 style={{ margin: 0 }}>Bạn không có quyền truy cập trang quản trị</h2>
				<p style={{ margin: 0, maxWidth: "480px" }}>
					Trang này chỉ dành cho tài khoản quản trị viên. Bạn đang đăng nhập bằng tài khoản
					khách hàng ({user.email}) — nếu bạn cần quyền quản trị, hãy liên hệ quản trị viên của
					cửa hàng.
				</p>
				<a href="/" style={{ fontWeight: 600 }}>
					Về trang chủ
				</a>
			</div>
		);
	}

	return <>{children}</>;
};


const HomeWithRedirect: React.FC = () => {
	const { user } = useAuth();

	if (user?.role === "admin") {
		return <Navigate to="/admin" replace />;
	}

	return <HomePage />;
};

const App: React.FC = () => {
	return (
		<ConfigProvider theme={antdTheme}>
		<ThemeProvider theme={theme}>
			<CssBaseline />
			<AuthProvider>
				<CartProvider>
					<WishlistProvider>
					<Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
						<div className="App">
							<Routes>
								<Route index element={<HomeWithRedirect />} />
								<Route path="/" element={<HomeWithRedirect />} />
								<Route path="/home" element={<HomeWithRedirect />} />
								<Route path="/products" element={<HomePage />} />
								<Route path="/products/:id" element={<ProductDetailPage />} />
								<Route path="/stores" element={<StoresPage />} />
								<Route path="/login" element={<LoginPage />} />
								<Route path="/register" element={<RegisterPage />} />
								<Route path="/forgot-password" element={<ForgotPasswordPage />} />
								<Route path="/reset-password" element={<ResetPasswordPage />} />

								<Route
									path="/cart"
									element={
										<ProtectedRoute>
											<CartPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/checkout"
									element={
										<ProtectedRoute>
											<CheckoutPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/order-success"
									element={
										<ProtectedRoute>
											<OrderSuccessPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/order-success/:orderNumber"
									element={
										<ProtectedRoute>
											<OrderSuccessPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/order-failed"
									element={
										<ProtectedRoute>
											<OrderFailedPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/order-failed/:orderNumber"
									element={
										<ProtectedRoute>
											<OrderFailedPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/orders"
									element={
										<ProtectedRoute>
											<OrdersPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/orders/:orderNumber"
									element={
										<ProtectedRoute>
											<OrderDetailPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/profile"
									element={
										<ProtectedRoute>
											<ProfilePage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/profile/edit"
									element={
										<ProtectedRoute>
											<UpdateProfilePage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/addresses"
									element={
										<ProtectedRoute>
											<AddressPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/my-reviews"
									element={
										<ProtectedRoute>
											<MyReviewsPage />
										</ProtectedRoute>
									}
								/>

								<Route
									path="/wishlist"
									element={
										<ProtectedRoute>
											<WishlistPage />
										</ProtectedRoute>
									}
								/>

								<Route
									path="/stepup"
									element={
										<ProtectedRoute>
											<StepUpPage />
										</ProtectedRoute>
									}
								/>

								<Route
									path="/admin"
									element={
										<ProtectedRoute adminOnly>
											<AdminDashboard />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/users"
									element={
										<ProtectedRoute adminOnly>
											<AdminUsersPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/laptops"
									element={
										<ProtectedRoute adminOnly>
											<AdminLaptopsPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/orders"
									element={
										<ProtectedRoute adminOnly>
											<AdminOrdersPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/banners"
									element={
										<ProtectedRoute adminOnly>
											<AdminBannersPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/categories"
									element={
										<ProtectedRoute adminOnly>
											<AdminCategoriesPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/brands"
									element={
										<ProtectedRoute adminOnly>
											<AdminBrandsPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/store-locations"
									element={
										<ProtectedRoute adminOnly>
											<AdminStoreLocationsPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/coupons"
									element={
										<ProtectedRoute adminOnly>
											<AdminCouponsPage />
										</ProtectedRoute>
									}
								/>
								<Route
									path="/admin/reviews"
									element={
										<ProtectedRoute adminOnly>
											<AdminReviewsPage />
										</ProtectedRoute>
									}
								/>

								<Route
									path="/admin/security"
									element={
										<ProtectedRoute adminOnly>
											<AdminSecurityPage />
										</ProtectedRoute>
									}
								/>

								<Route path="*" element={<NotFoundPage />} />
							</Routes>

							<Toaster
								position="top-right"
								toastOptions={{
									duration: 4000,
									style: {
										background: colors.background.paper,
										color: colors.text.primary,
									},
									success: {
										duration: 3000,
										style: {
											background: colors.success.main,
											color: colors.success.contrastText,
										},
									},
									error: {
										duration: 4000,
										style: {
											background: colors.error.main,
											color: colors.error.contrastText,
										},
									},
								}}
							/>
						</div>
					</Router>
					</WishlistProvider>
				</CartProvider>
			</AuthProvider>
		</ThemeProvider>
		</ConfigProvider>
	);
};

export default App;
