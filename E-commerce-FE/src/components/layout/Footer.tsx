import React, { useEffect, useState } from "react";
import { Layout, Typography, Row, Col, Space, Button, Input, Divider } from "antd";
import FacebookIcon from "@mui/icons-material/Facebook";
import TwitterIcon from "@mui/icons-material/Twitter";
import InstagramIcon from "@mui/icons-material/Instagram";
import YouTubeIcon from "@mui/icons-material/YouTube";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SendIcon from "@mui/icons-material/Send";
import FavoriteIcon from "@mui/icons-material/Favorite";
import ComputerIcon from "@mui/icons-material/Computer";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { storeLocationService, StoreLocation } from "../../services/storeLocationService";
import { colors, gradients, shadows, transitions } from "../../theme/tokens";

// Fix for default marker icon
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

let DefaultIcon = L.icon({
	iconUrl: icon,
	shadowUrl: iconShadow,
	iconSize: [25, 41],
	iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

const { Footer: AntFooter } = Layout;
const { Title, Text, Link } = Typography;

const Footer: React.FC = () => {
	const [storeLocation, setStoreLocation] = useState<StoreLocation | null>(null);

	useEffect(() => {
		loadStoreLocation();
	}, []);

	const loadStoreLocation = async () => {
		try {
			const location = await storeLocationService.getMainStoreLocation();
			setStoreLocation(location);
		} catch (error) {
			console.error("Error loading store location:", error);
		}
	};
	return (
		<AntFooter
			style={{
				background: gradients.primary,
				position: "relative",
				overflow: "hidden",
			}}
		>
			{/* Background Elements */}
			<div
				style={{
					position: "absolute",
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					background: `
						radial-gradient(circle at 20% 80%, rgba(255,255,255,0.1) 0%, transparent 50%),
						radial-gradient(circle at 80% 20%, rgba(255,255,255,0.08) 0%, transparent 50%),
						radial-gradient(circle at 40% 40%, rgba(255,255,255,0.05) 0%, transparent 50%)
					`,
				}}
			/>

			<div style={{ position: "relative", zIndex: 1 }}>
				{/* Main Footer Content */}
				<div
					style={{
						maxWidth: "1400px",
						margin: "0 auto",
						padding: "80px 40px 0",
					}}
				>
					<Row gutter={[48, 48]}>
						{/* Brand Section */}
						<Col xs={24} sm={12} lg={8}>
							<div style={{ marginBottom: "32px" }}>
								<div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
									<div
										style={{
											marginRight: "16px",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
										}}
									>
										<ComputerIcon sx={{ fontSize: 42, color: colors.common.white }} />
									</div>
									<div>
										<Title
											level={2}
											style={{
												color: colors.common.white,
												margin: 0,
												fontSize: "32px",
												fontWeight: "bold",
												textShadow: "0 2px 12px rgba(0,0,0,0.3)",
											}}
										>
											TechStore
										</Title>
										<div
											style={{
												color: "rgba(255,255,255,0.9)",
												fontSize: "14px",
												fontWeight: "500",
												letterSpacing: "2px",
												textTransform: "uppercase",
												marginTop: "4px",
											}}
										>
											Premium Laptops
										</div>
									</div>
								</div>

								<Text
									style={{
										color: "rgba(255,255,255,0.9)",
										fontSize: "16px",
										lineHeight: "1.6",
										display: "block",
										marginBottom: "24px",
									}}
								>
									Chuyên cung cấp laptop chất lượng cao với công nghệ tiên tiến nhất. Cam kết
									mang đến trải nghiệm mua sắm tuyệt vời và dịch vụ hậu mãi hoàn hảo.
								</Text>

								{/* Social Media */}
								<div style={{ marginBottom: "24px" }}>
									<Text
										style={{
											color: colors.common.white,
											fontSize: "16px",
											fontWeight: "600",
											display: "block",
											marginBottom: "16px",
										}}
									>
										Theo dõi chúng tôi
									</Text>
									<Space size="large">
										{[
											{ icon: FacebookIcon, label: "Facebook" },
											{ icon: TwitterIcon, label: "Twitter" },
											{ icon: InstagramIcon, label: "Instagram" },
											{ icon: YouTubeIcon, label: "YouTube" },
										].map(({ icon: Icon, label }, index) => (
											<div
												key={index}
												role="button"
												aria-label={label}
												style={{
													width: "48px",
													height: "48px",
													borderRadius: "50%",
													background: "rgba(255,255,255,0.15)",
													backdropFilter: "blur(10px)",
													border: "1px solid rgba(255,255,255,0.2)",
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													cursor: "pointer",
													transition: `all ${transitions.css.normal}`,
												}}
												onMouseEnter={(e) => {
													e.currentTarget.style.background =
														"rgba(255,255,255,0.32)";
													e.currentTarget.style.transform =
														"scale(1.08) translateY(-2px)";
													e.currentTarget.style.boxShadow = shadows.lg;
												}}
												onMouseLeave={(e) => {
													e.currentTarget.style.background =
														"rgba(255,255,255,0.15)";
													e.currentTarget.style.transform =
														"scale(1) translateY(0)";
													e.currentTarget.style.boxShadow = "none";
												}}
											>
												<Icon sx={{ fontSize: 20, color: colors.common.white }} />
											</div>
										))}
									</Space>
								</div>

								{/* Newsletter */}
								<div
									style={{
										background: "rgba(255,255,255,0.1)",
										backdropFilter: "blur(10px)",
										border: "1px solid rgba(255,255,255,0.2)",
										borderRadius: "16px",
										padding: "24px",
									}}
								>
									<Text
										style={{
											color: colors.common.white,
											fontSize: "16px",
											fontWeight: "600",
											display: "block",
											marginBottom: "12px",
										}}
									>
										Đăng ký nhận tin tức
									</Text>
									<Text
										style={{
											color: "rgba(255,255,255,0.8)",
											fontSize: "14px",
											display: "block",
											marginBottom: "16px",
										}}
									>
										Nhận thông báo về sản phẩm mới và ưu đãi đặc biệt
									</Text>
									<div style={{ display: "flex", gap: "8px" }}>
										<Input
											placeholder="Email của bạn..."
											style={{
												flex: 1,
												borderRadius: "12px",
												border: "1px solid rgba(255,255,255,0.3)",
												background: "rgba(255,255,255,0.1)",
												color: colors.common.white,
											}}
										/>
										<Button
											type="primary"
											aria-label="Đăng ký nhận tin"
											icon={<SendIcon sx={{ fontSize: 18 }} />}
											style={{
												background: gradients.primary,
												border: "none",
												borderRadius: "12px",
												boxShadow: shadows.md,
											}}
										/>
									</div>
								</div>
							</div>
						</Col>

						{/* Quick Links */}
						<Col xs={24} sm={12} lg={4}>
							<Title
								level={4}
								style={{
									color: colors.common.white,
									marginBottom: "24px",
									fontSize: "18px",
									fontWeight: "600",
								}}
							>
								Sản phẩm
							</Title>
							<div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
								{[
									{ title: "Laptop Gaming", href: "/products?category=gaming" },
									{ title: "Laptop Văn phòng", href: "/products?category=office" },
									{ title: "Ultrabook", href: "/products?category=ultrabook" },
									{ title: "Workstation", href: "/products?category=workstation" },
									{ title: "Laptop AI", href: "/products?category=ai" },
									{ title: "Phụ kiện", href: "/accessories" },
								].map((item, index) => (
									<Link
										key={index}
										href={item.href}
										className="ftr-link"
										style={{
											color: "rgba(255,255,255,0.8)",
											fontSize: "14px",
											transition: `all ${transitions.css.normal}`,
											textDecoration: "none",
											padding: "4px 0",
											display: "inline-block",
										}}
										onMouseEnter={(e) => {
											e.currentTarget.style.color = colors.common.white;
											e.currentTarget.style.transform = "translateX(4px)";
										}}
										onMouseLeave={(e) => {
											e.currentTarget.style.color = "rgba(255,255,255,0.8)";
											e.currentTarget.style.transform = "translateX(0)";
										}}
									>
										{item.title}
									</Link>
								))}
							</div>
						</Col>

						{/* Support */}
						<Col xs={24} sm={12} lg={4}>
							<Title
								level={4}
								style={{
									color: colors.common.white,
									marginBottom: "24px",
									fontSize: "18px",
									fontWeight: "600",
								}}
							>
								Hỗ trợ
							</Title>
							<div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
								{[
									{ title: "Trung tâm trợ giúp", href: "/help" },
									{ title: "Chính sách bảo hành", href: "/warranty" },
									{ title: "Giao hàng & Lắp đặt", href: "/shipping" },
									{ title: "Đổi trả & Hoàn tiền", href: "/return-policy" },
									{ title: "Thanh toán", href: "/payment" },
									{ title: "Bảo mật thông tin", href: "/privacy" },
								].map((item, index) => (
									<Link
										key={index}
										href={item.href}
										className="ftr-link"
										style={{
											color: "rgba(255,255,255,0.8)",
											fontSize: "14px",
											transition: `all ${transitions.css.normal}`,
											textDecoration: "none",
											padding: "4px 0",
											display: "inline-block",
										}}
										onMouseEnter={(e) => {
											e.currentTarget.style.color = colors.common.white;
											e.currentTarget.style.transform = "translateX(4px)";
										}}
										onMouseLeave={(e) => {
											e.currentTarget.style.color = "rgba(255,255,255,0.8)";
											e.currentTarget.style.transform = "translateX(0)";
										}}
									>
										{item.title}
									</Link>
								))}
							</div>
						</Col>

						{/* Contact Info */}
						<Col xs={24} sm={12} lg={8}>
							<Title
								level={4}
								style={{
									color: colors.common.white,
									marginBottom: "24px",
									fontSize: "18px",
									fontWeight: "600",
								}}
							>
								Thông tin liên hệ
							</Title>
							<div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
								{(storeLocation
									? [
											{
												icon: LocationOnIcon,
												title: "Địa chỉ",
												content: `${storeLocation.address}, ${storeLocation.ward}, ${storeLocation.district}, ${storeLocation.city}`,
											},
											{
												icon: PhoneIcon,
												title: "Hotline",
												content: storeLocation.phone,
											},
											{
												icon: MailIcon,
												title: "Email",
												content: storeLocation.email || "support@techstore.vn",
											},
											{
												icon: AccessTimeIcon,
												title: "Giờ làm việc",
												content:
													storeLocation.openingHours ||
													"8:00 - 22:00 (Thứ 2 - Chủ nhật)",
											},
									  ]
									: [
											{
												icon: LocationOnIcon,
												title: "Địa chỉ",
												content: "123 Đường Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh",
											},
											{
												icon: PhoneIcon,
												title: "Hotline",
												content: "1900-1234 (Miễn phí)",
											},
											{
												icon: MailIcon,
												title: "Email",
												content: "support@techstore.vn",
											},
											{
												icon: AccessTimeIcon,
												title: "Giờ làm việc",
												content: "8:00 - 22:00 (Thứ 2 - Chủ nhật)",
											},
									  ]
								).map((item, index) => (
									<div
										key={index}
										style={{
											display: "flex",
											alignItems: "flex-start",
											gap: "12px",
										}}
									>
										<div
											style={{
												width: "40px",
												height: "40px",
												borderRadius: "12px",
												background: "rgba(255,255,255,0.15)",
												backdropFilter: "blur(10px)",
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												marginTop: "2px",
											}}
										>
											<item.icon sx={{ fontSize: 18, color: colors.common.white }} />
										</div>
										<div>
											<Text
												style={{
													color: colors.common.white,
													fontSize: "14px",
													fontWeight: "600",
													display: "block",
													marginBottom: "4px",
												}}
											>
												{item.title}
											</Text>
											<Text
												style={{
													color: "rgba(255,255,255,0.8)",
													fontSize: "14px",
													lineHeight: "1.4",
												}}
											>
												{item.content}
											</Text>
										</div>
									</div>
								))}
							</div>

							{/* Trust Badges */}
							<div
								style={{
									marginTop: "32px",
									padding: "20px",
									background: "rgba(255,255,255,0.1)",
									backdropFilter: "blur(10px)",
									border: "1px solid rgba(255,255,255,0.2)",
									borderRadius: "16px",
								}}
							>
								<Text
									style={{
										color: colors.common.white,
										fontSize: "14px",
										fontWeight: "600",
										display: "block",
										marginBottom: "12px",
									}}
								>
									Cam kết chất lượng
								</Text>
								<div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
									{[
										"✅ Bảo hành chính hãng",
										"🚚 Giao hàng miễn phí",
										"� Uy tín 10 năm",
									].map((badge, index) => (
										<div
											key={index}
											style={{
												background: "rgba(255,255,255,0.2)",
												padding: "6px 12px",
												borderRadius: "20px",
												fontSize: "12px",
												color: colors.common.white,
											}}
										>
											{badge}
										</div>
									))}
								</div>
							</div>
						</Col>
					</Row>

					{/* Map Section */}
					{storeLocation && (
						<div style={{ marginTop: "60px" }}>
							<Title
								level={3}
								style={{
									color: colors.common.white,
									marginBottom: "24px",
									fontSize: "24px",
									fontWeight: "600",
									textAlign: "center",
								}}
							>
								📍 Vị trí cửa hàng
							</Title>
							<div
								style={{
									borderRadius: "16px",
									overflow: "hidden",
									boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
									border: "2px solid rgba(255,255,255,0.2)",
								}}
							>
								<MapContainer
									center={[storeLocation.latitude, storeLocation.longitude]}
									zoom={15}
									style={{ height: "400px", width: "100%" }}
									scrollWheelZoom={false}
								>
									<TileLayer
										attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
										url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
									/>
									<Marker position={[storeLocation.latitude, storeLocation.longitude]}>
										<Popup>
											<div style={{ minWidth: "200px" }}>
												<strong
													style={{
														fontSize: "16px",
														display: "block",
														marginBottom: "8px",
													}}
												>
													{storeLocation.name}
												</strong>
												<div
													style={{
														fontSize: "13px",
														color: colors.text.secondary,
														marginBottom: "4px",
													}}
												>
													📍 {storeLocation.address}, {storeLocation.ward}
												</div>
												<div
													style={{
														fontSize: "13px",
														color: colors.text.secondary,
														marginBottom: "4px",
													}}
												>
													{storeLocation.district}, {storeLocation.city}
												</div>
												<div
													style={{
														fontSize: "13px",
														color: colors.text.secondary,
														marginBottom: "4px",
													}}
												>
													📞 {storeLocation.phone}
												</div>
												{storeLocation.email && (
													<div
														style={{
															fontSize: "13px",
															color: colors.text.secondary,
															marginBottom: "4px",
														}}
													>
														📧 {storeLocation.email}
													</div>
												)}
												{storeLocation.openingHours && (
													<div style={{ fontSize: "13px", color: colors.text.secondary }}>
														🕐 {storeLocation.openingHours}
													</div>
												)}
											</div>
										</Popup>
									</Marker>
								</MapContainer>
							</div>
						</div>
					)}
				</div>

				{/* Bottom Bar */}
				<div
					style={{
						borderTop: "1px solid rgba(255,255,255,0.2)",
						marginTop: "60px",
						padding: "24px 40px",
						background: "rgba(0,0,0,0.2)",
						backdropFilter: "blur(10px)",
					}}
				>
					<div
						style={{
							maxWidth: "1400px",
							margin: "0 auto",
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							flexWrap: "wrap",
							gap: "16px",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
							<Text style={{ color: "rgba(255,255,255,0.8)", fontSize: "14px" }}>
								© 2024 TechStore Premium Laptops.
							</Text>
							<FavoriteIcon sx={{ color: colors.error.light, fontSize: 14 }} />
							<Text style={{ color: "rgba(255,255,255,0.8)", fontSize: "14px" }}>
								Made with love in Vietnam
							</Text>
						</div>

						<Space size="large">
							<Link href="/terms" style={{ color: "rgba(255,255,255,0.8)", fontSize: "14px" }}>
								Điều khoản sử dụng
							</Link>
							<Divider type="vertical" style={{ borderColor: "rgba(255,255,255,0.3)" }} />
							<Link href="/privacy" style={{ color: "rgba(255,255,255,0.8)", fontSize: "14px" }}>
								Chính sách bảo mật
							</Link>
							<Divider type="vertical" style={{ borderColor: "rgba(255,255,255,0.3)" }} />
							<Link href="/cookies" style={{ color: "rgba(255,255,255,0.8)", fontSize: "14px" }}>
								Cookie Policy
							</Link>
						</Space>
					</div>
				</div>
			</div>

			<style>{`
				@media (prefers-reduced-motion: reduce) {
					.ftr-link {
						transition: none !important;
					}
				}
			`}</style>
		</AntFooter>
	);
};

export default Footer;
