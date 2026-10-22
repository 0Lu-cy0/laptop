import React, { useState } from "react";
import { Layout, Menu, Button, Dropdown, Avatar, Typography } from "antd";
import {
	Dashboard,
	Laptop,
	ShoppingCart,
	Image,
	MenuOpen,
	Menu as MenuIcon,
	Person,
	Logout,
	Settings,
	People,
	Category,
	Business,
	Store,
	CardGiftcard,
	Star,
	Security,
} from "@mui/icons-material";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { tokens } from "../../theme/tokens";

const { Sider, Content } = Layout;
const { Text } = Typography;

interface AdminLayoutProps {
	children: React.ReactNode;
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
	const [collapsed, setCollapsed] = useState(false);
	const location = useLocation();
	const navigate = useNavigate();
	const { user, logout } = useAuth();

	const handleLogout = () => {
		logout();
		navigate("/login");
	};

	const userMenuItems = [
		{
			key: "profile",
			icon: <Person sx={{ fontSize: 18 }} />,
			label: "Hồ sơ cá nhân",
			onClick: () => navigate("/profile"),
		},
		{
			key: "settings",
			icon: <Settings sx={{ fontSize: 18 }} />,
			label: "Cài đặt",
		},
		{
			type: "divider" as const,
		},
		{
			key: "logout",
			icon: <Logout sx={{ fontSize: 18 }} />,
			label: "Đăng xuất",
			onClick: handleLogout,
			style: { color: tokens.colors.error.main },
		},
	];

	const menuItems = [
		{
			key: "/admin",
			icon: <Dashboard sx={{ fontSize: 18 }} />,
			label: <Link to="/admin">Dashboard</Link>,
		},
		{
			key: "/admin/users",
			icon: <People sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/users">Quản lý người dùng</Link>,
		},
		{
			key: "/admin/laptops",
			icon: <Laptop sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/laptops">Quản lý Laptop</Link>,
		},
		{
			key: "/admin/orders",
			icon: <ShoppingCart sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/orders">Quản lý Đơn hàng</Link>,
		},
		{
			key: "/admin/reviews",
			icon: <Star sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/reviews">Quản lý Đánh giá</Link>,
		},
		{
			key: "/admin/banners",
			icon: <Image sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/banners">Quản lý Banner</Link>,
		},
		{
			key: "/admin/categories",
			icon: <Category sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/categories">Quản lý Danh mục</Link>,
		},
		{
			key: "/admin/brands",
			icon: <Business sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/brands">Quản lý Thương hiệu</Link>,
		},
		{
			key: "/admin/coupons",
			icon: <CardGiftcard sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/coupons">Quản lý Coupon</Link>,
		},
		{
			key: "/admin/store-locations",
			icon: <Store sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/store-locations">Địa chỉ Cửa hàng</Link>,
		},
		{
			key: "/admin/security",
			icon: <Security sx={{ fontSize: 18 }} />,
			label: <Link to="/admin/security">Giám sát An ninh</Link>,
		},
	];

	return (
		<Layout style={{ minHeight: "100vh" }}>
			<Layout>
				<Sider
					trigger={null}
					collapsible
					collapsed={collapsed}
					style={{
						background: tokens.colors.background.paper,
						boxShadow: "2px 0 8px rgba(0,0,0,0.1)",
						marginTop: "64px", // Header height
						height: "calc(100vh - 64px)",
						position: "fixed",
						left: 0,
						top: 0,
						zIndex: 100,
					}}
					width={250}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							padding: "16px",
							borderBottom: `1px solid ${tokens.colors.divider}`,
						}}
					>
						{!collapsed && user && (
							<div style={{ display: "flex", alignItems: "center", flex: 1 }}>
								<Avatar
									size={32}
									icon={<Person sx={{ fontSize: 18 }} />}
									style={{
										background: tokens.gradients.primary,
										marginRight: "8px",
									}}
								/>
								<div style={{ overflow: "hidden" }}>
									<Text
										strong
										style={{
											fontSize: "14px",
											display: "block",
											whiteSpace: "nowrap",
											overflow: "hidden",
											textOverflow: "ellipsis",
										}}
									>
										{user.email.split("@")[0]}
									</Text>
									<Text
										type="secondary"
										style={{
											fontSize: "12px",
											display: "block",
											whiteSpace: "nowrap",
											overflow: "hidden",
											textOverflow: "ellipsis",
										}}
									>
										Admin
									</Text>
								</div>
							</div>
						)}

						<Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={["click"]}>
							<Button
								type="text"
								icon={collapsed ? <Person sx={{ fontSize: 18 }} /> : <Settings sx={{ fontSize: 18 }} />}
								style={{
									border: "none",
									background: "transparent",
								}}
							/>
						</Dropdown>
					</div>

					<Button
						type="text"
						icon={collapsed ? <MenuIcon sx={{ fontSize: 18 }} /> : <MenuOpen sx={{ fontSize: 18 }} />}
						onClick={() => setCollapsed(!collapsed)}
						style={{
							fontSize: "16px",
							width: "100%",
							height: 48,
							border: "none",
							borderBottom: `1px solid ${tokens.colors.divider}`,
						}}
					/>

					<Menu
						mode="inline"
						selectedKeys={[location.pathname]}
						items={menuItems}
						style={{
							border: "none",
							background: tokens.colors.background.paper,
						}}
					/>
				</Sider>

				<Layout
					style={{
						marginLeft: collapsed ? 80 : 250,
						transition: "margin-left 0.3s",
					}}
				>
					<Content
						style={{
							minHeight: "100vh",
							background: tokens.colors.background.default,
						}}
					>
						{children}
					</Content>
				</Layout>
			</Layout>
		</Layout>
	);
};

export default AdminLayout;
