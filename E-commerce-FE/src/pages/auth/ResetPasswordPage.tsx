import React, { useState } from "react";
import {
	Container,
	Paper,
	TextField,
	Button,
	Typography,
	Box,
	Link,
	CircularProgress,
} from "@mui/material";
import { useForm } from "react-hook-form";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { LockReset } from "@mui/icons-material";
import { authService } from "../../services/authService";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";
import Layout from "../../components/layout/Layout";
import toast from "react-hot-toast";

// Trang đặt lại mật khẩu độc lập (route /reset-password): khớp đúng
// contract BE POST /api/auth/v1/reset-password { email, otp, password }.
// Luồng đầy đủ (OTP tới được inbox) chưa chứng minh được cho tới khi
// mail gửi được — đó là việc test lại sau push, không suy đoán ở đây.
interface ResetFormData {
	email: string;
	otp: string;
	password: string;
	confirmPassword: string;
}

const ResetPasswordPage: React.FC = () => {
	const [loading, setLoading] = useState(false);
	const navigate = useNavigate();
	const shouldReduceMotion = useReducedMotion();

	const {
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<ResetFormData>();

	const password = watch("password");

	const onSubmit = async (data: ResetFormData) => {
		if (data.password !== data.confirmPassword) {
			toast.error("Mật khẩu xác nhận không khớp!");
			return;
		}

		try {
			setLoading(true);
			const response = await authService.resetPassword(data.email, data.otp, data.password);

			if (response.success) {
				toast.success("Đặt lại mật khẩu thành công!");
				navigate("/login");
			}
		} catch (error: any) {
			logApiError("ResetPasswordPage: reset password failed", error);
			toast.error(getApiErrorMessage(error, "Có lỗi xảy ra khi đặt lại mật khẩu"));
		} finally {
			setLoading(false);
		}
	};

	return (
		<Layout>
			<Container component="main" maxWidth="sm" sx={{ py: 8 }}>
				<motion.div
					initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.4 }}
				>
				<Paper elevation={3} sx={{ p: 4, borderRadius: "var(--radius-xl)", boxShadow: "var(--shadow-lg)" }}>
					<Box sx={{ textAlign: "center", mb: 4 }}>
						<Box
							sx={{
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								width: 56,
								height: 56,
								mx: "auto",
								mb: 2,
								borderRadius: "50%",
								bgcolor: "primary.main",
								color: "common.white",
							}}
						>
							<LockReset />
						</Box>
						<Typography component="h1" variant="h4" gutterBottom>
							Đặt lại mật khẩu
						</Typography>
						<Typography variant="body1" color="text.secondary">
							Nhập email, mã OTP đã nhận và mật khẩu mới
						</Typography>
					</Box>

					<Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 1 }}>
						<TextField
							{...register("email", {
								required: "Email là bắt buộc",
								pattern: {
									value: /^\S+@\S+$/i,
									message: "Email không hợp lệ",
								},
							})}
							margin="normal"
							required
							fullWidth
							label="Email"
							autoComplete="email"
							autoFocus
							error={!!errors.email}
							helperText={errors.email?.message}
						/>
						<TextField
							{...register("otp", {
								required: "OTP là bắt buộc",
								minLength: {
									value: 4,
									message: "OTP phải có ít nhất 4 ký tự",
								},
							})}
							margin="normal"
							required
							fullWidth
							label="Mã OTP"
							error={!!errors.otp}
							helperText={errors.otp?.message}
						/>
						<TextField
							{...register("password", {
								required: "Mật khẩu là bắt buộc",
								minLength: {
									value: 8,
									message: "Mật khẩu phải có ít nhất 8 ký tự",
								},
								pattern: {
									value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
									message: "Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 chữ thường và 1 số",
								},
							})}
							margin="normal"
							required
							fullWidth
							label="Mật khẩu mới"
							type="password"
							error={!!errors.password}
							helperText={errors.password?.message}
						/>
						<TextField
							{...register("confirmPassword", {
								required: "Xác nhận mật khẩu là bắt buộc",
								validate: (value) => value === password || "Mật khẩu xác nhận không khớp",
							})}
							margin="normal"
							required
							fullWidth
							label="Xác nhận mật khẩu"
							type="password"
							error={!!errors.confirmPassword}
							helperText={errors.confirmPassword?.message}
						/>
						<Button
							type="submit"
							fullWidth
							variant="contained"
							sx={{ mt: 3, mb: 2, borderRadius: "var(--radius-lg)" }}
							disabled={loading}
						>
							{loading ? <CircularProgress size={24} /> : "Đặt lại mật khẩu"}
						</Button>
					</Box>

					<Box sx={{ textAlign: "center", mt: 3 }}>
						<Link component={RouterLink} to="/forgot-password" variant="body2">
							Chưa có mã OTP? Gửi lại OTP
						</Link>
					</Box>
					<Box sx={{ textAlign: "center", mt: 1 }}>
						<Link component={RouterLink} to="/login" variant="body2">
							Quay lại đăng nhập
						</Link>
					</Box>
				</Paper>
				</motion.div>
			</Container>
		</Layout>
	);
};

export default ResetPasswordPage;
