import React, { useState, useEffect, useRef } from "react";
import {
	Container,
	TextField,
	Typography,
	Box,
	Alert,
	CircularProgress,
	InputAdornment,
	IconButton,
} from "@mui/material";
import {
	LockPerson as StepUpIcon,
	Visibility,
	VisibilityOff,
	ArrowForward,
	Logout as LogoutIcon,
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";
import { useAuth } from "../../contexts/AuthContext";
import Layout from "../../components/layout/Layout";
import { Button } from "../../components/ui";
import api from "../../services/api";

/**
 * StepUpPage — trang xác thực lại phiên (route /stepup, ProtectedRoute).
 *
 * Khi phiên bị cascade gắn cờ `stepup_required` (quyết định BLOCK) và người dùng
 * chạm vào action nhạy cảm (tạo đơn, đổi mật khẩu), backend trả
 * 401 { code: "STEPUP_REQUIRED" } và FE chuyển tới đây.
 *
 * - Nhập đúng mật khẩu hiện tại -> POST /api/auth/v1/stepup/verify 200 ->
 *   cờ bị xoá, quay lại trang trước (location.state.from) hoặc "/".
 * - Sai mật khẩu -> đếm attempts; đủ 3 lần -> BE trả 401 SESSION_TERMINATED
 *   (huỷ phiên), FE hiển thị "phiên đã bị huỷ, vui lòng đăng nhập lại" và
 *   chuyển /login.
 *
 * Lưu ý: request verify dùng `_retry: true` để interceptor refresh-token của
 * api.ts không tự retry (tránh vô tình tiêu thêm attempts phía server).
 */

const PageWrapper = styled.div`
	min-height: 100vh;
	background: ${tokens.gradients.primary};
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 2rem 1rem;
	position: relative;
	overflow: hidden;

	@media (prefers-reduced-motion: reduce) {
		&::before {
			animation: none;
		}
	}

	&::before {
		content: "";
		position: absolute;
		top: -50%;
		right: -50%;
		width: 100%;
		height: 100%;
		background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
		animation: float 20s ease-in-out infinite;
	}

	@keyframes float {
		0%, 100% { transform: translate(0, 0) rotate(0deg); }
		50% { transform: translate(50px, 50px) rotate(180deg); }
	}
`;

const StepUpCard = styled(motion.div)`
	background: ${tokens.colors.background.paper};
	border-radius: ${tokens.radius.xl}px;
	padding: 2.5rem 2rem;
	box-shadow: ${tokens.shadows.xl};
	max-width: 460px;
	width: 100%;
	position: relative;
	z-index: 1;

	@media (max-width: 600px) {
		padding: 2rem 1.5rem;
	}
`;

const IconBadge = styled.div`
	width: 64px;
	height: 64px;
	border-radius: ${tokens.radius.full}px;
	background: ${tokens.colors.warning.bg};
	color: ${tokens.colors.warning.dark};
	display: flex;
	align-items: center;
	justify-content: center;
	margin: 0 auto 1rem auto;
`;

const MAX_ATTEMPTS = 3;

const StepUpPage: React.FC = () => {
	const navigate = useNavigate();
	const location = useLocation();
	const { logout } = useAuth();
	const shouldReduceMotion = useReducedMotion();
	const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [attempts, setAttempts] = useState(0);
	const [fieldError, setFieldError] = useState<string | null>(null);
	const [generalError, setGeneralError] = useState<string | null>(null);
	const [terminated, setTerminated] = useState(false);

	useEffect(() => {
		return () => {
			if (redirectTimer.current) clearTimeout(redirectTimer.current);
		};
	}, []);

	const returnTo = (location.state as { from?: string } | null)?.from || "/";

	const handleTerminated = async () => {
		setTerminated(true);
		setGeneralError(null);
		setFieldError(null);
		try {
			await logout();
		} catch (e) {
			console.warn("Logout after session termination failed:", e);
		}
		redirectTimer.current = setTimeout(() => navigate("/login", { replace: true }), 3000);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (submitting || terminated) return;
		if (!password) {
			setFieldError("Vui lòng nhập mật khẩu hiện tại");
			return;
		}
		setFieldError(null);
		setGeneralError(null);
		setSubmitting(true);

		try {
			// _retry: true -> interceptor api.ts bỏ qua refresh tự động, không retry request này.
			await api.post(
				"/auth/v1/stepup/verify",
				{ currentPassword: password },
				{ _retry: true } as any,
			);
			// 200: cờ stepup_required đã được xoá -> quay lại nơi người dùng đang làm dở.
			navigate(returnTo, { replace: true });
		} catch (err: any) {
			const code = err.response?.data?.code;
			const newAttempts = attempts + 1;

			if (code === "SESSION_TERMINATED" || newAttempts >= MAX_ATTEMPTS) {
				await handleTerminated();
			} else if (code === "STEPUP_REQUIRED" || err.response?.status === 401) {
				setAttempts(newAttempts);
				setFieldError(
					`Mật khẩu không đúng. Còn ${MAX_ATTEMPTS - newAttempts} lần thử. ` +
					`Sai ${MAX_ATTEMPTS} lần sẽ huỷ phiên hiện tại.`,
				);
			} else {
				setGeneralError(err.response?.data?.message || "Xác thực thất bại, vui lòng thử lại");
			}
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Layout>
			<PageWrapper>
				<StepUpCard
					initial={shouldReduceMotion ? {} : { opacity: 0, y: 24 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.4 }}
				>
					<IconBadge>
						<StepUpIcon sx={{ fontSize: 32 }} aria-hidden />
					</IconBadge>
					<Typography
						variant="h5"
						component="h1"
						align="center"
						sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.primary, mb: 1 }}
					>
						Xác thực lại phiên làm việc
					</Typography>
					<Typography variant="body2" align="center" sx={{ color: tokens.colors.text.secondary, mb: 3 }}>
						Hệ thống phát hiện hoạt động bất thường trên phiên của bạn.
						Vui lòng nhập <strong>mật khẩu hiện tại</strong> để tiếp tục thao tác nhạy cảm.
						Đây là lớp bảo vệ bổ sung, không phải lỗi của bạn.
					</Typography>

					{terminated ? (
						<Alert severity="error" icon={<LogoutIcon />} sx={{ mb: 2 }}>
							<Typography sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
								Phiên đã bị huỷ, vui lòng đăng nhập lại.
							</Typography>
							<Typography variant="body2">
								Đang chuyển về trang đăng nhập…
							</Typography>
						</Alert>
					) : (
						<Box component="form" onSubmit={handleSubmit} noValidate>
							{generalError && (
								<Alert severity="error" sx={{ mb: 2 }} onClose={() => setGeneralError(null)}>
									{generalError}
								</Alert>
							)}
							<TextField
								fullWidth
								label="Mật khẩu hiện tại"
								type={showPassword ? "text" : "password"}
								value={password}
								onChange={(e) => {
									setPassword(e.target.value);
									if (fieldError) setFieldError(null);
								}}
								autoComplete="current-password"
								autoFocus
								disabled={submitting}
								error={Boolean(fieldError)}
								helperText={fieldError || (attempts > 0 ? `Đã thử sai ${attempts}/${MAX_ATTEMPTS} lần` : " ")}
								margin="normal"
								InputProps={{
									endAdornment: (
										<InputAdornment position="end">
											<IconButton
												aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
												onClick={() => setShowPassword((v) => !v)}
												edge="end"
												tabIndex={-1}
											>
												{showPassword ? <VisibilityOff /> : <Visibility />}
											</IconButton>
										</InputAdornment>
									),
								}}
								sx={{ mb: 1 }}
							/>
							<Button
								type="submit"
								fullWidth
								variant="primary"
								disabled={submitting}
								style={{ marginTop: "1rem", minHeight: "44px" }}
							>
								{submitting ? (
									<CircularProgress size={22} sx={{ color: tokens.colors.common.white }} />
								) : (
									<>
										Xác thực và tiếp tục <ArrowForward sx={{ ml: 1, fontSize: 18 }} />
									</>
								)}
							</Button>
							<Typography variant="caption" align="center" sx={{ color: tokens.colors.text.tertiary, display: "block", mt: 2 }}>
								Nhập sai {MAX_ATTEMPTS} lần liên tiếp sẽ huỷ phiên hiện tại để bảo vệ tài khoản.
							</Typography>
						</Box>
					)}
				</StepUpCard>
			</PageWrapper>
		</Layout>
	);
};

export default StepUpPage;
