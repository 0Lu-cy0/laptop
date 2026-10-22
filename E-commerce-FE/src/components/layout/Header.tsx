import React, { useEffect, useState } from "react";
import { Layout, Button, Badge, Dropdown, Input, Space, Typography, Avatar, Divider, Row, Col } from "antd";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import PersonIcon from "@mui/icons-material/Person";
import LogoutIcon from "@mui/icons-material/Logout";
import HomeIcon from "@mui/icons-material/Home";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SettingsIcon from "@mui/icons-material/Settings";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import StarIcon from "@mui/icons-material/Star";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../../contexts/AuthContext";
import { useCart } from "../../contexts/CartContext";
import { useNavigate, useLocation } from "react-router-dom";
import { colors, gradients, shadows, transitions } from "../../theme/tokens";

const { Header: AntHeader } = Layout;

interface HeaderProps {
	onMenuToggle?: () => void;
	showMenuButton?: boolean;
}

const Header: React.FC<HeaderProps> = ({ onMenuToggle, showMenuButton }) => {
	const { user, logout } = useAuth();
	const { getTotalItems } = useCart();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchFocused, setSearchFocused] = useState(false);
	const [searchValue, setSearchValue] = useState("");
	const [scrolled, setScrolled] = useState(false);
	const shouldReduceMotion = useReducedMotion();

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	const isHomeRoute =
		location.pathname === "/" || location.pathname === "/home" || location.pathname === "/products";

	const handleHomeClick = () => {
		if (isHomeRoute) {
			window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
		} else {
			navigate("/");
		}
	};

	const handleProductsClick = () => {
		if (isHomeRoute) {
			document.getElementById("products-section")?.scrollIntoView({
				behavior: shouldReduceMotion ? "auto" : "smooth",
			});
		} else {
			navigate("/", { state: { scrollToProducts: true } });
		}
	};

	const handleSearch = (value: string) => {
		if (value.trim()) {
			navigate(`/products?search=${encodeURIComponent(value)}`);
		}
	};

	const handleLogout = () => {
		logout();
		navigate("/");
	};

	const userMenuItems = user
		? [
				{
					key: "profile",
					icon: <PersonIcon sx={{ fontSize: 20 }} />,
					label: (
						<div style={{ padding: "4px 0" }}>
							<div style={{ fontWeight: "500" }}>Hồ sơ cá nhân</div>
							<div style={{ fontSize: "12px", color: colors.text.secondary }}>Quản lý thông tin</div>
						</div>
					),
					onClick: () => navigate("/profile"),
				},
				{
					key: "orders",
					icon: <ShoppingCartIcon sx={{ fontSize: 20 }} />,
					label: (
						<div style={{ padding: "4px 0" }}>
							<div style={{ fontWeight: "500" }}>Đơn hàng của tôi</div>
							<div style={{ fontSize: "12px", color: colors.text.secondary }}>Theo dõi đơn hàng</div>
						</div>
					),
					onClick: () => navigate("/orders"),
				},
				{
					key: "reviews",
					icon: <StarIcon sx={{ fontSize: 20 }} />,
					label: (
						<div style={{ padding: "4px 0" }}>
							<div style={{ fontWeight: "500" }}>Đánh giá của tôi</div>
							<div style={{ fontSize: "12px", color: colors.text.secondary }}>Quản lý đánh giá</div>
						</div>
					),
					onClick: () => navigate("/my-reviews"),
				},
				...(user.role === "admin"
					? [
							{
								key: "admin",
								icon: <SettingsIcon sx={{ fontSize: 20 }} />,
								label: (
									<div style={{ padding: "4px 0" }}>
										<div style={{ fontWeight: "500", color: colors.secondary.main }}>
											Quản trị viên
										</div>
										<div style={{ fontSize: "12px", color: colors.text.secondary }}>Bảng điều khiển</div>
									</div>
								),
								onClick: () => navigate("/admin"),
							},
					  ]
					: []),
				{
					type: "divider" as const,
				},
				{
					key: "logout",
					icon: <LogoutIcon sx={{ fontSize: 20 }} />,
					label: "Đăng xuất",
					onClick: handleLogout,
					style: { color: colors.error.main },
				},
		  ]
		: [];

	return (
		<>
			<AntHeader
				style={{
					position: "fixed",
					top: 0,
					left: 0,
					right: 0,
					height: "64px",
					zIndex: 1000,
					background: colors.background.paper,
					boxShadow: scrolled ? shadows.lg : shadows.sm,
					transition: `box-shadow ${transitions.css.normal}, background-color ${transitions.css.normal}`,
					display: "flex",
					alignItems: "center",
					padding: "0 24px",
					borderBottom: `1px solid ${colors.divider}`,
					lineHeight: "normal",
				}}
			>
				<div
					style={{
						width: "100%",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: "20px",
					}}
				>
					<div
						onClick={handleHomeClick}
						className="hdr-logo"
						style={{
							display: "flex",
							alignItems: "center",
							cursor: "pointer",
							transition: `all ${transitions.css.normal}`,
							flexShrink: 0,
						}}
					>
						<motion.div
							whileHover={shouldReduceMotion ? undefined : { scale: 1.05 }}
							whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
							transition={{ duration: transitions.duration.fast / 1000 }}
							style={{
								marginRight: "12px",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								width: "40px",
								height: "40px",
								background: gradients.primary,
								borderRadius: "10px",
								boxShadow: shadows.md,
							}}
						>
							<ShoppingBagIcon sx={{ fontSize: 22, color: colors.common.white }} />
						</motion.div>
						<div className="logo-text">
							<div
								style={{
									color: colors.text.primary,
									fontSize: "22px",
									fontWeight: 700,
									lineHeight: "1.2",
									letterSpacing: "-0.5px",
									background: gradients.primary,
									WebkitBackgroundClip: "text",
									WebkitTextFillColor: "transparent",
								}}
							>
								TechStore
							</div>
							<div
								style={{
									color: colors.text.secondary,
									fontSize: "10px",
									fontWeight: 500,
									letterSpacing: "0.5px",
									textTransform: "uppercase",
									marginTop: "1px",
								}}
							>
								Premium Laptops
							</div>
						</div>
					</div>

					<div
						className="desktop-nav"
						style={{ display: "flex", alignItems: "center", marginLeft: "8px" }}
					>
						<Space size="small">
							<Button
								type="text"
								icon={<HomeIcon sx={{ fontSize: 18 }} />}
								onClick={handleHomeClick}
								className="hdr-nav-btn"
								style={{
									color: colors.text.secondary,
									height: "36px",
									borderRadius: "8px",
									padding: "0 14px",
									fontWeight: 500,
									fontSize: "14px",
									display: "flex",
									alignItems: "center",
								}}
							>
								Trang chủ
							</Button>
							<Button
								type="text"
								icon={<ShoppingBagIcon sx={{ fontSize: 18 }} />}
								onClick={handleProductsClick}
								className="hdr-nav-btn"
								style={{
									color: colors.text.secondary,
									height: "36px",
									borderRadius: "8px",
									padding: "0 14px",
									fontWeight: 500,
									fontSize: "14px",
									display: "flex",
									alignItems: "center",
								}}
							>
								Sản phẩm
							</Button>
						</Space>
					</div>

					<div style={{ flex: "1 1 auto", minWidth: 0, maxWidth: "500px", marginLeft: "16px" }}>
						<Space.Compact
							style={{
								width: "100%",
								height: "40px",
								borderRadius: "8px",
								boxShadow: searchFocused ? shadows.md : undefined,
								transition: `box-shadow ${transitions.css.fast}`,
							}}
						>
							<Input
								placeholder="Tìm kiếm laptop, thương hiệu, cấu hình..."
								allowClear
								size="large"
								value={searchValue}
								onChange={(e) => {
									setSearchValue(e.target.value);
									if (e.target.value === "") handleSearch("");
								}}
								onPressEnter={() => handleSearch(searchValue)}
								onFocus={() => setSearchFocused(true)}
								onBlur={() => setSearchFocused(false)}
								style={{ height: "40px" }}
							/>
							<Button
								type="primary"
								aria-label="Tìm kiếm"
								icon={<SearchIcon sx={{ fontSize: 20 }} />}
								onClick={() => handleSearch(searchValue)}
								style={{
									background: gradients.primary,
									border: "none",
									height: "40px",
								}}
							/>
						</Space.Compact>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "8px",
							marginLeft: "16px",
							flexShrink: 0,
						}}
					>
						<Space size="small">
							<Button
								type="text"
								aria-label="Danh sách yêu thích"
								icon={<FavoriteBorderIcon sx={{ fontSize: 18 }} />}
								onClick={() => navigate("/wishlist")}
								className="hide-on-mobile hdr-icon-btn"
								style={{
									height: "40px",
									width: "40px",
									borderRadius: "10px",
									background: colors.background.default,
									border: `1px solid ${colors.divider}`,
									color: colors.text.secondary,
								}}
							/>

							<Badge count={0} size="small" offset={[-4, 4]} className="hide-on-mobile">
								<Button
									type="text"
									aria-label="Thông báo"
									icon={<NotificationsIcon sx={{ fontSize: 18 }} />}
									className="hdr-icon-btn"
									style={{
										height: "40px",
										width: "40px",
										borderRadius: "10px",
										background: colors.background.default,
										border: `1px solid ${colors.divider}`,
										color: colors.text.secondary,
									}}
								/>
							</Badge>

							<Badge count={getTotalItems()} size="small" offset={[-4, 4]}>
								<Button
									type="text"
									aria-label="Giỏ hàng"
									icon={<ShoppingCartIcon sx={{ fontSize: 20, color: colors.common.white }} />}
									onClick={() => navigate("/cart")}
									className="hdr-cart-btn"
									style={{
										height: "40px",
										width: "40px",
										borderRadius: "10px",
										background: gradients.primary,
										border: "none",
										color: colors.common.white,
									}}
								/>
							</Badge>

							<Divider type="vertical" style={{ borderColor: colors.divider, height: "28px" }} />

							{user ? (
								<Dropdown
									menu={{ items: userMenuItems }}
									placement="bottomRight"
									trigger={["click"]}
									popupRender={(menu) => (
										<div
											style={{
												background: colors.background.paper,
												borderRadius: "16px",
												boxShadow: shadows.xl,
												padding: "8px 0",
												minWidth: "240px",
												overflow: "hidden",
											}}
										>
											<div
												style={{
													padding: "16px 20px",
													borderBottom: `1px solid ${colors.divider}`,
													marginBottom: "8px",
													display: "flex",
													alignItems: "center",
													gap: "12px",
												}}
											>
												<Avatar
													size={48}
													icon={<PersonIcon sx={{ fontSize: 24 }} />}
													style={{
														background: gradients.primary,
														boxShadow: shadows.md,
													}}
												/>
												<div style={{ flex: 1 }}>
													<div
														style={{
															fontWeight: 600,
															fontSize: "15px",
															color: colors.text.primary,
														}}
													>
														{user.email.split("@")[0]}
													</div>
													<div
														style={{
															fontSize: "13px",
															color: colors.text.secondary,
															marginTop: "2px",
														}}
													>
														{user.email}
													</div>
													{user.role === "admin" && (
														<div
															style={{
																fontSize: "11px",
																color: colors.primary.main,
																fontWeight: 700,
																textTransform: "uppercase",
																marginTop: "4px",
																letterSpacing: "0.5px",
															}}
														>
															Quản trị viên
														</div>
													)}
												</div>
											</div>
											{menu}
										</div>
									)}
								>
									<Button
										type="text"
										className="hdr-user-btn"
										style={{
											height: "40px",
											borderRadius: "10px",
											padding: "0 14px",
											background: colors.background.default,
											border: `1px solid ${colors.divider}`,
											display: "flex",
											alignItems: "center",
											gap: "9px",
											maxWidth: "180px",
										}}
									>
										<Avatar
											size={32}
											icon={<PersonIcon sx={{ fontSize: 18 }} />}
											style={{
												background: gradients.primary,
												boxShadow: shadows.sm,
											}}
										/>
										<span
											style={{
												color: colors.text.primary,
												fontWeight: 500,
												fontSize: "14px",
												maxWidth: "100px",
												overflow: "hidden",
												textOverflow: "ellipsis",
											}}
											className="user-name"
										>
											{user.email.split("@")[0]}
										</span>
									</Button>
								</Dropdown>
							) : (
								<Space size="small">
									<Button
										type="text"
										onClick={() => navigate("/login")}
										className="hdr-auth-btn"
										style={{
											height: "36px",
											borderRadius: "8px",
											padding: "0 18px",
											border: `1.5px solid ${colors.divider}`,
											color: colors.text.secondary,
											fontWeight: 600,
											fontSize: "14px",
											display: "flex",
											alignItems: "center",
										}}
									>
										Đăng nhập
									</Button>
									<Button
										type="primary"
										onClick={() => navigate("/register")}
										className="hdr-auth-primary"
										style={{
											height: "36px",
											borderRadius: "8px",
											padding: "0 18px",
											background: gradients.primary,
											border: "none",
											fontWeight: 600,
											fontSize: "14px",
											boxShadow: shadows.md,
											display: "flex",
											alignItems: "center",
										}}
									>
										Đăng ký
									</Button>
								</Space>
							)}
						</Space>
					</div>
				</div>
			</AntHeader>

			<style>{`
				.logo-text {
					display: none;
				}
				@media (min-width: 576px) {
					.logo-text {
						display: block;
					}
				}
				.desktop-nav {
					display: none !important;
				}
				@media (min-width: 992px) {
					.desktop-nav {
						display: block !important;
					}
				}
				.hide-on-mobile {
					display: none !important;
				}
				@media (min-width: 576px) {
					.hide-on-mobile {
						display: flex !important;
					}
				}
				.user-name {
					display: none !important;
				}
				@media (min-width: 576px) {
					.user-name {
						display: inline !important;
					}
				}
				.hdr-nav-btn {
					transition: color ${transitions.css.fast}, background-color ${transitions.css.fast} !important;
				}
				.hdr-nav-btn:hover {
					color: var(--primary-main) !important;
					background: var(--background) !important;
				}
				.hdr-icon-btn, .hdr-user-btn, .hdr-auth-btn {
					transition: color ${transitions.css.fast}, border-color ${transitions.css.fast}, background-color ${transitions.css.fast} !important;
				}
				.hdr-icon-btn:hover, .hdr-user-btn:hover, .hdr-auth-btn:hover {
					color: var(--primary-main) !important;
					border-color: var(--primary-main) !important;
				}
				.hdr-cart-btn, .hdr-auth-primary {
					transition: box-shadow ${transitions.css.normal}, filter ${transitions.css.fast} !important;
				}
				.hdr-cart-btn:hover, .hdr-auth-primary:hover {
					box-shadow: var(--shadow-lg) !important;
					filter: brightness(1.06);
				}
				.hdr-nav-btn:focus-visible, .hdr-icon-btn:focus-visible,
				.hdr-user-btn:focus-visible, .hdr-auth-btn:focus-visible,
				.hdr-cart-btn:focus-visible, .hdr-auth-primary:focus-visible {
					outline: 2px solid var(--primary-main);
					outline-offset: 2px;
				}
				@media (prefers-reduced-motion: reduce) {
					.hdr-logo, .hdr-nav-btn, .hdr-icon-btn, .hdr-user-btn,
					.hdr-auth-btn, .hdr-cart-btn, .hdr-auth-primary {
						transition: none !important;
					}
				}
			`}</style>
		</>
	);
};

export default Header;
