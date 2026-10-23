import React, { useState, useRef } from "react";
import {
	Card,
	Typography,
	Input,
	Button,
	Row,
	Col,
	Avatar,
	Modal,
	List,
	Dropdown,
	Upload,
	Space,
	Divider,
	Badge,
	Skeleton,
	Tag,
} from "antd";
import {
	Visibility,
	PhotoCamera,
	Edit,
	Home,
	Lock,
	Person,
	Mail,
	Phone,
	CalendarMonth,
	Man,
	Woman,
	Settings,
	Star,
	CheckCircle,
} from "@mui/icons-material";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import { avatarService, AvatarHistory } from "../../services/avatarService";
import { userService } from "../../services/userService";
import { getApiErrorMessage } from "../../utils/apiError";
import { tokens } from "../../theme/tokens";
import toast from "react-hot-toast";

const { Title, Text, Paragraph } = Typography;

const ProfilePage: React.FC = () => {
	const { user, logout } = useAuth();
	const navigate = useNavigate();
	const [avatarHistory, setAvatarHistory] = useState<AvatarHistory[]>([]);
	const [historyModalOpen, setHistoryModalOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	// ---- Đổi mật khẩu (E1) ----
	const [pwModalOpen, setPwModalOpen] = useState(false);
	const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
	const [pwErrors, setPwErrors] = useState<{ currentPassword?: string; newPassword?: string; confirmPassword?: string }>({});
	const [pwSubmitting, setPwSubmitting] = useState(false);
	const [pwSuccess, setPwSuccess] = useState(false);

	const openChangePassword = () => {
		setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
		setPwErrors({});
		setPwSuccess(false);
		setPwModalOpen(true);
	};

	const handleChangePassword = async () => {
		const errors: typeof pwErrors = {};
		if (!pwForm.currentPassword) errors.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
		if (!pwForm.newPassword) errors.newPassword = "Vui lòng nhập mật khẩu mới";
		else if (pwForm.newPassword === pwForm.currentPassword)
			errors.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại";
		if (!pwForm.confirmPassword) errors.confirmPassword = "Vui lòng nhập lại mật khẩu mới";
		else if (pwForm.confirmPassword !== pwForm.newPassword)
			errors.confirmPassword = "Mật khẩu nhập lại không khớp";
		setPwErrors(errors);
		if (Object.keys(errors).length > 0) return;

		setPwSubmitting(true);
		try {
			await userService.changePassword({
				currentPassword: pwForm.currentPassword,
				newPassword: pwForm.newPassword,
				confirmPassword: pwForm.confirmPassword,
			});
			// B3: BE thu hồi mọi token (kể cả phiên này) sau khi đổi mật khẩu —
			// báo rõ cho người dùng và đưa về /login khi họ bấm "Đăng nhập lại".
			setPwSuccess(true);
		} catch (error: any) {
			const errorCode = error?.response?.data?.errorCode;
			const message = getApiErrorMessage(error, "Đổi mật khẩu thất bại. Vui lòng thử lại.");
			if (errorCode === "PASSWORD_WEAK") {
				setPwErrors({ newPassword: message });
			} else if (message === "Current password is incorrect") {
				setPwErrors({ currentPassword: message });
			} else {
				toast.error(message);
			}
		} finally {
			setPwSubmitting(false);
		}
	};

	const handleRelogin = async () => {
		setPwModalOpen(false);
		await logout();
		navigate("/login", { replace: true });
	};

	const handleAvatarUpload = () => {
		fileInputRef.current?.click();
	};

	const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (!file) return;

		setLoading(true);
		try {
			await avatarService.uploadAvatar(file);
			toast.success("Tải ảnh đại diện thành công!");
		} catch (error: any) {
			toast.error(error.message || "Lỗi khi tải ảnh đại diện");
		} finally {
			setLoading(false);
		}
	};

	const handleShowAvatarHistory = async () => {
		setLoading(true);
		try {
			const history = await avatarService.getAvatarHistory();
			setAvatarHistory(history);
			setHistoryModalOpen(true);
		} catch (error: any) {
			toast.error(error.message || "Lỗi khi tải lịch sử ảnh đại diện");
		} finally {
			setLoading(false);
		}
	};

	const avatarMenuItems = [
		{
			key: "view",
			icon: <Visibility sx={{ fontSize: 18 }} />,
			label: "Xem ảnh đại diện",
			onClick: handleShowAvatarHistory,
		},
		{
			key: "upload",
			icon: <PhotoCamera sx={{ fontSize: 18 }} />,
			label: "Chọn ảnh đại diện",
			onClick: handleAvatarUpload,
		},
	];

	if (!user) {
		return (
			<Layout>
				<div
					style={{
						maxWidth: "1200px",
						margin: "0 auto",
						padding: "120px 40px 40px",
						minHeight: "100vh",
						background: tokens.colors.background.default,
					}}
				>
					<Card
						style={{
							textAlign: "center",
							borderRadius: "24px",
							padding: "40px",
							boxShadow: tokens.shadows.xl,
						}}
					>
						<Title level={3}>Bạn cần đăng nhập để xem trang này</Title>
					</Card>
				</div>
			</Layout>
		);
	}

	const getRoleTag = (role: string) => {
		switch (role) {
			case "admin":
				return <Tag color={tokens.colors.secondary.main}>Quản trị viên</Tag>;
			case "user":
				return <Tag color={tokens.colors.primary.main}>Khách hàng</Tag>;
			default:
				return <Tag color="default">Chưa xác định</Tag>;
		}
	};

	const getGenderIcon = (gender: string) => {
		switch (gender) {
			case "MALE":
				return <Man sx={{ fontSize: 18, color: tokens.colors.primary.main }} />;
			case "FEMALE":
				return <Woman sx={{ fontSize: 18, color: tokens.colors.secondary.main }} />;
			default:
				return <Person sx={{ fontSize: 18, color: tokens.colors.text.secondary }} />;
		}
	};

	return (
		<Layout>
			<div
				style={{
					background: tokens.gradients.primary,
					minHeight: "100vh",
					padding: "120px 40px 40px",
					position: "relative",
					overflow: "hidden",
				}}
			>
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

				<div style={{ maxWidth: "1400px", margin: "0 auto", position: "relative", zIndex: 1 }}>
					<Card
						style={{
							borderRadius: "24px",
							marginBottom: "32px",
							padding: "40px",
							background: "rgba(255,255,255,0.95)",
							backdropFilter: "blur(20px)",
							boxShadow: tokens.shadows.xl,
							border: "1px solid rgba(255,255,255,0.2)",
						}}
					>
						<Row gutter={[32, 32]} align="middle">
							<Col xs={24} lg={8}>
								<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
									<Dropdown
										menu={{ items: avatarMenuItems }}
										placement="bottomCenter"
										trigger={["click"]}
									>
										<Badge
											count={
												<Button
													type="primary"
													shape="circle"
													size="small"
													icon={<PhotoCamera sx={{ fontSize: 18 }} />}
													style={{
														background: tokens.gradients.primary,
														border: "none",
														boxShadow: tokens.shadows.md,
														width: "44px",
														height: "44px",
														minWidth: "44px",
													}}
												/>
											}
											offset={[-15, 15]}
										>
											<Avatar
												size={120}
												src={user.avatar}
												icon={<Person sx={{ fontSize: 48 }} />}
												style={{
													cursor: "pointer",
													border: "6px solid rgba(255,255,255,0.8)",
													boxShadow: tokens.shadows.lg,
													background: tokens.gradients.primary,
													opacity: loading ? 0.6 : 1,
													transition: `all ${tokens.transitions.css.normal}`,
												}}
											/>
										</Badge>
									</Dropdown>

									<input
										type="file"
										accept="image/*"
										style={{ display: "none" }}
										ref={fileInputRef}
										onChange={handleFileChange}
									/>

									<Space
										direction="vertical"
										size="small"
										style={{ textAlign: "center", marginTop: "20px" }}
									>
										<Title level={3} style={{ margin: 0, color: tokens.colors.text.primary }}>
											{user.fullName || "Chưa cập nhật"}
										</Title>
										<Text style={{ color: tokens.colors.text.secondary, fontSize: "16px" }}>
											{user.email}
										</Text>
										{getRoleTag(user.role)}
									</Space>
								</div>
							</Col>

							<Col xs={24} lg={16}>
								<Card
									style={{
										background: tokens.gradients.primary,
										color: tokens.colors.common.white,
										borderRadius: "20px",
										border: "none",
									}}
								>
									<Row gutter={[24, 24]}>
										<Col xs={24} sm={12}>
											<div style={{ textAlign: "center", padding: "20px" }}>
												<Star sx={{ fontSize: 32, marginBottom: "12px" }} />
												<div style={{ fontSize: "24px", fontWeight: "bold" }}>
													VIP
												</div>
												<div style={{ fontSize: "14px", opacity: 0.9 }}>
													Khách hàng thân thiết
												</div>
											</div>
										</Col>
										<Col xs={24} sm={12}>
											<div style={{ textAlign: "center", padding: "20px" }}>
												<Settings sx={{ fontSize: 32, marginBottom: "12px" }} />
												<div style={{ fontSize: "24px", fontWeight: "bold" }}>
													100%
												</div>
												<div style={{ fontSize: "14px", opacity: 0.9 }}>
													Hồ sơ hoàn thiện
												</div>
											</div>
										</Col>
									</Row>
								</Card>

								<Row gutter={[16, 16]} style={{ marginTop: "24px" }}>
									<Col span={8}>
										<Button
											type="primary"
											size="large"
											block
											icon={<Edit sx={{ fontSize: 18 }} />}
											onClick={() => navigate("/profile/edit")}
											style={{
												background: tokens.gradients.primary,
												border: "none",
												borderRadius: "12px",
												height: "48px",
												fontWeight: "600",
												boxShadow: tokens.shadows.md,
											}}
										>
											Chỉnh sửa
										</Button>
									</Col>
									<Col span={8}>
										<Button
											size="large"
											block
											icon={<Home sx={{ fontSize: 18 }} />}
											onClick={() => navigate("/addresses")}
											style={{
												borderRadius: "12px",
												height: "48px",
												fontWeight: "600",
											}}
										>
											Địa chỉ
										</Button>
									</Col>
									<Col span={8}>
										<Button
											size="large"
											block
											icon={<Lock sx={{ fontSize: 18 }} />}
											onClick={openChangePassword}
											style={{
												borderRadius: "12px",
												height: "48px",
												fontWeight: "600",
											}}
										>
											Đổi mật khẩu
										</Button>
									</Col>
								</Row>
							</Col>
						</Row>
					</Card>

					<Row gutter={[32, 32]}>
						<Col xs={24} lg={12}>
							<Card
								title={
									<div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
										<Person sx={{ fontSize: 20, color: tokens.colors.primary.main }} />
										<span>Thông tin cá nhân</span>
									</div>
								}
								style={{
									borderRadius: "20px",
									boxShadow: tokens.shadows.lg,
									background: "rgba(255,255,255,0.95)",
									backdropFilter: "blur(20px)",
								}}
							>
								<Space direction="vertical" size="large" style={{ width: "100%" }}>
									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										<Person
											sx={{
												fontSize: 18,
												color: tokens.colors.text.secondary,
												marginRight: "16px",
											}}
										/>
										<div style={{ flex: 1 }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												HỌ VÀ TÊN
											</Text>
											<Text style={{ fontSize: "16px", fontWeight: "500" }}>
												{user.fullName || "Chưa cập nhật"}
											</Text>
										</div>
									</div>

									<Divider style={{ margin: 0 }} />

									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										<Mail
											sx={{
												fontSize: 18,
												color: tokens.colors.text.secondary,
												marginRight: "16px",
											}}
										/>
										<div style={{ flex: 1 }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												EMAIL
											</Text>
											<Text style={{ fontSize: "16px", fontWeight: "500" }}>
												{user.email}
											</Text>
										</div>
									</div>

									<Divider style={{ margin: 0 }} />

									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										<Phone
											sx={{
												fontSize: 18,
												color: tokens.colors.text.secondary,
												marginRight: "16px",
											}}
										/>
										<div style={{ flex: 1 }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												SỐ ĐIỆN THOẠI
											</Text>
											<Text style={{ fontSize: "16px", fontWeight: "500" }}>
												{user.phoneNumber || "Chưa cập nhật"}
											</Text>
										</div>
									</div>
								</Space>
							</Card>
						</Col>

						<Col xs={24} lg={12}>
							<Card
								title={
									<div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
										<CalendarMonth sx={{ fontSize: 20, color: tokens.colors.primary.main }} />
										<span>Thông tin bổ sung</span>
									</div>
								}
								style={{
									borderRadius: "20px",
									boxShadow: tokens.shadows.lg,
									background: "rgba(255,255,255,0.95)",
									backdropFilter: "blur(20px)",
								}}
							>
								<Space direction="vertical" size="large" style={{ width: "100%" }}>
									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										<CalendarMonth
											sx={{
												fontSize: 18,
												color: tokens.colors.text.secondary,
												marginRight: "16px",
											}}
										/>
										<div style={{ flex: 1 }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												NGÀY SINH
											</Text>
											<Text style={{ fontSize: "16px", fontWeight: "500" }}>
												{user.dateOfBirth
													? new Date(user.dateOfBirth).toLocaleDateString(
															"vi-VN",
													  )
													: "Chưa cập nhật"}
											</Text>
										</div>
									</div>

									<Divider style={{ margin: 0 }} />

									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										{getGenderIcon(user.gender)}
										<div style={{ flex: 1, marginLeft: "16px" }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												GIỚI TÍNH
											</Text>
											<Text style={{ fontSize: "16px", fontWeight: "500" }}>
												{user.gender === "MALE"
													? "Nam"
													: user.gender === "FEMALE"
													? "Nữ"
													: "Chưa cập nhật"}
											</Text>
										</div>
									</div>

									<Divider style={{ margin: 0 }} />

									<div style={{ display: "flex", alignItems: "center", padding: "16px 0" }}>
										<Person
											sx={{
												fontSize: 18,
												color: tokens.colors.text.secondary,
												marginRight: "16px",
											}}
										/>
										<div style={{ flex: 1 }}>
											<Text
												style={{
													color: tokens.colors.text.secondary,
													fontSize: "12px",
													display: "block",
												}}
											>
												VAI TRÒ
											</Text>
											<div style={{ marginTop: "8px" }}>{getRoleTag(user.role)}</div>
										</div>
									</div>
								</Space>
							</Card>
						</Col>
					</Row>
				</div>

				<Modal
					title={
						<div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
							<Lock sx={{ fontSize: 20 }} />
							<span>Đổi mật khẩu</span>
						</div>
					}
					open={pwModalOpen}
					onCancel={() => !pwSubmitting && setPwModalOpen(false)}
					footer={null}
					width={480}
					destroyOnClose
				>
					{pwSuccess ? (
						<div style={{ textAlign: "center", padding: "16px 8px" }}>
							<CheckCircle sx={{ fontSize: 56, color: tokens.colors.success.main, marginBottom: "12px" }} />
							<Title level={4} style={{ marginTop: 0 }}>
								Đổi mật khẩu thành công!
							</Title>
							<Paragraph style={{ color: tokens.colors.text.secondary }}>
								Vì lý do bảo mật, phiên đăng nhập hiện tại đã bị thu hồi. Vui lòng đăng nhập lại
								bằng mật khẩu mới.
							</Paragraph>
							<Button
								type="primary"
								size="large"
								block
								onClick={handleRelogin}
								style={{
									background: tokens.gradients.primary,
									border: "none",
									borderRadius: "12px",
									height: "48px",
									fontWeight: "600",
									marginTop: "8px",
								}}
							>
								Đăng nhập lại
							</Button>
						</div>
					) : (
						<div>
							<div style={{ marginBottom: "16px" }}>
								<Text strong>Mật khẩu hiện tại</Text>
								<Input.Password
									value={pwForm.currentPassword}
									onChange={(e) => {
										setPwForm({ ...pwForm, currentPassword: e.target.value });
										if (pwErrors.currentPassword)
											setPwErrors({ ...pwErrors, currentPassword: undefined });
									}}
									placeholder="Nhập mật khẩu hiện tại"
									status={pwErrors.currentPassword ? "error" : undefined}
									autoComplete="current-password"
									style={{ marginTop: "6px", borderRadius: "10px", height: "44px" }}
								/>
								{pwErrors.currentPassword && (
									<Text type="danger" style={{ display: "block", marginTop: "4px", fontSize: "13px" }}>
										{pwErrors.currentPassword}
									</Text>
								)}
							</div>
							<div style={{ marginBottom: "16px" }}>
								<Text strong>Mật khẩu mới</Text>
								<Input.Password
									value={pwForm.newPassword}
									onChange={(e) => {
										setPwForm({ ...pwForm, newPassword: e.target.value });
										if (pwErrors.newPassword)
											setPwErrors({ ...pwErrors, newPassword: undefined });
									}}
									placeholder="Nhập mật khẩu mới"
									status={pwErrors.newPassword ? "error" : undefined}
									autoComplete="new-password"
									style={{ marginTop: "6px", borderRadius: "10px", height: "44px" }}
								/>
								{pwErrors.newPassword ? (
									<Text type="danger" style={{ display: "block", marginTop: "4px", fontSize: "13px" }}>
										{pwErrors.newPassword}
									</Text>
								) : (
									<Text type="secondary" style={{ display: "block", marginTop: "4px", fontSize: "13px" }}>
										Ít nhất 8 ký tự, gồm chữ thường, chữ HOA và số.
									</Text>
								)}
							</div>
							<div style={{ marginBottom: "8px" }}>
								<Text strong>Nhập lại mật khẩu mới</Text>
								<Input.Password
									value={pwForm.confirmPassword}
									onChange={(e) => {
										setPwForm({ ...pwForm, confirmPassword: e.target.value });
										if (pwErrors.confirmPassword)
											setPwErrors({ ...pwErrors, confirmPassword: undefined });
									}}
									placeholder="Nhập lại mật khẩu mới"
									status={pwErrors.confirmPassword ? "error" : undefined}
									autoComplete="new-password"
									style={{ marginTop: "6px", borderRadius: "10px", height: "44px" }}
									onPressEnter={handleChangePassword}
								/>
								{pwErrors.confirmPassword && (
									<Text type="danger" style={{ display: "block", marginTop: "4px", fontSize: "13px" }}>
										{pwErrors.confirmPassword}
									</Text>
								)}
							</div>
							<Space style={{ width: "100%", justifyContent: "flex-end", marginTop: "16px" }}>
								<Button onClick={() => setPwModalOpen(false)} disabled={pwSubmitting} style={{ borderRadius: "10px", height: "44px" }}>
									Hủy
								</Button>
								<Button
									type="primary"
									loading={pwSubmitting}
									onClick={handleChangePassword}
									style={{
										background: tokens.gradients.primary,
										border: "none",
										borderRadius: "10px",
										height: "44px",
										fontWeight: "600",
									}}
								>
									Đổi mật khẩu
								</Button>
							</Space>
						</div>
					)}
				</Modal>

				<Modal
					title={
						<div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
							<Visibility sx={{ fontSize: 20 }} />
							<span>Lịch sử ảnh đại diện</span>
						</div>
					}
					open={historyModalOpen}
					onCancel={() => setHistoryModalOpen(false)}
					footer={
						<Button
							type="primary"
							onClick={() => setHistoryModalOpen(false)}
							style={{
								background: tokens.gradients.primary,
								border: "none",
								borderRadius: "8px",
							}}
						>
							Đóng
						</Button>
					}
					width={600}
					styles={{
						body: { maxHeight: "60vh", overflowY: "auto" },
					}}
				>
					{loading ? (
						<Skeleton active />
					) : avatarHistory.length === 0 ? (
						<div style={{ textAlign: "center", padding: "40px" }}>
							<PhotoCamera
								sx={{
									fontSize: 48,
									color: tokens.colors.text.disabled,
									marginBottom: "16px",
								}}
							/>
							<Text style={{ color: tokens.colors.text.secondary }}>Chưa có lịch sử ảnh đại diện</Text>
						</div>
					) : (
						<List
							dataSource={avatarHistory}
							renderItem={(item, index) => (
								<List.Item>
									<List.Item.Meta
										avatar={
											<Avatar
												size={48}
												src={item.url}
												style={{
													border: `2px solid ${tokens.colors.divider}`,
												}}
											/>
										}
										title={`Ảnh đại diện ${index + 1}`}
										description={`Tải lên: ${new Date(item.uploadedAt).toLocaleString(
											"vi-VN",
										)}`}
									/>
								</List.Item>
							)}
						/>
					)}
				</Modal>
			</div>
		</Layout>
	);
};

export default ProfilePage;
