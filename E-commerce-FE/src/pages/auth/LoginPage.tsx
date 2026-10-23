import React, { useState } from "react";
import { Container, Paper, TextField, Typography, Box, Link, Alert, CircularProgress } from "@mui/material";
import { useForm } from "react-hook-form";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Email, Lock, ArrowForward } from "@mui/icons-material";
import { tokens } from "../../theme/tokens";
import styled from "@emotion/styled";
import { useAuth } from "../../contexts/AuthContext";
import Layout from "../../components/layout/Layout";
import { Button } from "../../components/ui";

interface LoginFormData {
	email: string;
	password: string;
}

const PageWrapper = styled.div`
	min-height: 100vh;
	background: ${tokens.gradients.primary};
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 2rem 1rem;
	position: relative;
	overflow: hidden;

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

	@media (prefers-reduced-motion: reduce) {
		&::before {
			animation: none;
		}
	}

	@keyframes float {
		0%,
		100% {
			transform: translate(0, 0) rotate(0deg);
		}
		50% {
			transform: translate(50px, 50px) rotate(180deg);
		}
	}
`;

const LoginCard = styled(motion.div)`
	background: var(--surface);
	border-radius: 2rem;
	padding: 3rem 2.5rem;
	box-shadow: var(--shadow-xl);
	max-width: 480px;
	width: 100%;
	position: relative;
	z-index: 1;

	@media (max-width: 600px) {
		padding: 2rem 1.5rem;
	}
`;

const GradientText = styled.h1`
	background: ${tokens.gradients.primary};
	-webkit-background-clip: text;
	-webkit-text-fill-color: transparent;
	background-clip: text;
	font-size: 2.5rem;
	font-weight: 700;
	margin-bottom: 0.5rem;
	text-align: center;
`;

const InputWrapper = styled.div`
	position: relative;
	margin-bottom: 1.5rem;

	.icon {
		position: absolute;
		left: 1rem;
		top: 1.5rem;
		color: var(--text-secondary);
		z-index: 1;
		pointer-events: none;
	}

	.MuiInputBase-input {
		padding-left: 3rem !important;
	}

	.MuiInputLabel-root {
		padding-left: 2.5rem;
	}

	.MuiInputLabel-shrink {
		padding-left: 0 !important;
	}
`;

const LoginPage: React.FC = () => {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const { login } = useAuth();
	const shouldReduceMotion = useReducedMotion();
	const navigate = useNavigate();
	const location = useLocation();
	const {
		register,
		handleSubmit,
		formState: { errors },
	} = useForm<LoginFormData>();

	const onSubmit = async (data: LoginFormData) => {
		try {
			setLoading(true);
			setError("");
			const loginResponse = await login(data);

			

			
			const isAdmin = loginResponse?.data?.role === "admin";
			const fromState = (location.state as { from?: string } | null)?.from;
			let savedReturnTo: string | null = null;
			try {
				savedReturnTo = sessionStorage.getItem("nckh_return_to");
				if (savedReturnTo) sessionStorage.removeItem("nckh_return_to");
			} catch {
				// sessionStorage không khả dụng — bỏ qua đích đã lưu
			}
			let destination = fromState || savedReturnTo;
			if (destination && destination.startsWith("/admin") && !isAdmin) {
				destination = null;
			}
			if (destination) {
				navigate(destination);
			} else if (isAdmin) {
				navigate("/admin");
			} else {
				navigate("/");
			}
		} catch (error: any) {
			setError(error.response?.data?.message || "Đăng nhập thất bại");
		} finally {
			setLoading(false);
		}
	};

	return (
		<PageWrapper>
			<LoginCard
				initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 50 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.5 }}
			>
				<GradientText>🚀 Chào mừng trở lại!</GradientText>
				<Typography variant="body1" color="text.secondary" sx={{ textAlign: "center", mb: 4 }}>
					Đăng nhập để tiếp tục mua sắm
				</Typography>

				{error && (
					<motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
						<Alert severity="error" sx={{ mb: 3, borderRadius: "12px" }}>
							{error}
						</Alert>
					</motion.div>
				)}

				<Box component="form" onSubmit={handleSubmit(onSubmit)}>
					<InputWrapper>
						<Email className="icon" style={{ fontSize: 20 }} />
						<TextField
							{...register("email", {
								required: "Email là bắt buộc",
								pattern: {
									value: /^\S+@\S+$/i,
									message: "Email không hợp lệ",
								},
							})}
							fullWidth
							label="Email"
							autoComplete="email"
							autoFocus
							error={!!errors.email}
							helperText={errors.email?.message}
							sx={{
								"& .MuiOutlinedInput-root": {
									borderRadius: "12px",
									"&:hover fieldset": {
										borderColor: tokens.colors.primary.main,
									},
									"&.Mui-focused fieldset": {
										borderColor: tokens.colors.primary.main,
									},
								},
							}}
						/>
					</InputWrapper>

					<InputWrapper>
						<Lock className="icon" style={{ fontSize: 20 }} />
						<TextField
							{...register("password", {
								required: "Mật khẩu là bắt buộc",
								minLength: {
									value: 6,
									message: "Mật khẩu phải có ít nhất 6 ký tự",
								},
							})}
							fullWidth
							label="Mật khẩu"
							type="password"
							autoComplete="current-password"
							error={!!errors.password}
							helperText={errors.password?.message}
							sx={{
								"& .MuiOutlinedInput-root": {
									borderRadius: "12px",
									"&:hover fieldset": {
										borderColor: tokens.colors.primary.main,
									},
									"&.Mui-focused fieldset": {
										borderColor: tokens.colors.primary.main,
									},
								},
							}}
						/>
					</InputWrapper>

					<Button
						type="submit"
						fullWidth
						size="lg"
						loading={loading}
						style={{ marginTop: "1rem", marginBottom: "1rem" }}
					>
						{!loading && (
							<>
								Đăng nhập <ArrowForward style={{ marginLeft: "8px", fontSize: 20 }} />
							</>
						)}
					</Button>

					<Box sx={{ textAlign: "center", mt: 3 }}>
						<Link
							component={RouterLink}
							to="/forgot-password"
							style={{
								display: "block",
								marginBottom: "12px",
								color: "var(--primary-main)",
								fontWeight: 500,
							}}
						>
							Quên mật khẩu?
						</Link>
						<Typography variant="body2" color="text.secondary">
							Chưa có tài khoản?{" "}
							<Link
								component={RouterLink}
								to="/register"
								style={{
									color: "var(--primary-main)",
									fontWeight: 600,
									textDecoration: "none",
								}}
							>
								Đăng ký ngay
							</Link>
						</Typography>
					</Box>
				</Box>
			</LoginCard>
		</PageWrapper>
	);
};

export default LoginPage;
