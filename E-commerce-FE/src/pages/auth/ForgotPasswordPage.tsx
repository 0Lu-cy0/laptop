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
	Stepper,
	Step,
	StepLabel,
} from "@mui/material";
import { useForm } from "react-hook-form";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { LockReset } from "@mui/icons-material";
import { authService } from "../../services/authService";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";
import Layout from "../../components/layout/Layout";
import toast from "react-hot-toast";

interface EmailFormData {
	email: string;
}

interface ResetFormData {
	otp: string;
	password: string;
	confirmPassword: string;
}

const ForgotPasswordPage: React.FC = () => {
	const [activeStep, setActiveStep] = useState(0);
	const [loading, setLoading] = useState(false);
	const [email, setEmail] = useState("");
	const navigate = useNavigate();
	const shouldReduceMotion = useReducedMotion();

	const {
		register: registerEmail,
		handleSubmit: handleSubmitEmail,
		formState: { errors: emailErrors },
	} = useForm<EmailFormData>();

	const {
		register: registerReset,
		handleSubmit: handleSubmitReset,
		watch,
		formState: { errors: resetErrors },
	} = useForm<ResetFormData>();

	const password = watch("password");
	const steps = ["Nhập email", "Xác minh OTP", "Đặt mật khẩu mới"];

	const onSubmitEmail = async (data: EmailFormData) => {
		try {
			setLoading(true);
			const response = await authService.forgotPassword(data.email);

			if (response.success) {
				toast.success("OTP đã được gửi đến email của bạn!");
				setEmail(data.email);
				setActiveStep(1);
			}
		} catch (error: any) {
			logApiError("ForgotPasswordPage: send OTP failed", error);
			toast.error(getApiErrorMessage(error, "Có lỗi xảy ra khi gửi OTP"));
		} finally {
			setLoading(false);
		}
	};

	const onSubmitReset = async (data: ResetFormData) => {
		if (data.password !== data.confirmPassword) {
			toast.error("Mật khẩu xác nhận không khớp!");
			return;
		}

		try {
			setLoading(true);
			const response = await authService.resetPassword(email, data.otp, data.password);

			if (response.success) {
				toast.success("Đặt lại mật khẩu thành công!");
				navigate("/login");
			}
		} catch (error: any) {
			logApiError("ForgotPasswordPage: reset password failed", error);
			toast.error(getApiErrorMessage(error, "Có lỗi xảy ra khi đặt lại mật khẩu"));
		} finally {
			setLoading(false);
		}
	};

	const renderEmailForm = () => (
		<Box component="form" onSubmit={handleSubmitEmail(onSubmitEmail)} sx={{ mt: 1 }}>
			<TextField
				{...registerEmail("email", {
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
				error={!!emailErrors.email}
				helperText={emailErrors.email?.message}
			/>
			<Button
			type="submit"
			fullWidth
			variant="contained"
			sx={{ mt: 3, mb: 2, borderRadius: "var(--radius-lg)" }}
			disabled={loading}
		>
				{loading ? <CircularProgress size={24} /> : "Gửi OTP"}
			</Button>
		</Box>
	);

	const renderResetForm = () => (
		<Box component="form" onSubmit={handleSubmitReset(onSubmitReset)} sx={{ mt: 1 }}>
			<TextField
				{...registerReset("otp", {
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
				autoFocus
				error={!!resetErrors.otp}
				helperText={resetErrors.otp?.message}
			/>
			<TextField
				{...registerReset("password", {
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
				error={!!resetErrors.password}
				helperText={resetErrors.password?.message}
			/>
			<TextField
				{...registerReset("confirmPassword", {
					required: "Xác nhận mật khẩu là bắt buộc",
					validate: (value) => value === password || "Mật khẩu xác nhận không khớp",
				})}
				margin="normal"
				required
				fullWidth
				label="Xác nhận mật khẩu"
				type="password"
				error={!!resetErrors.confirmPassword}
				helperText={resetErrors.confirmPassword?.message}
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
	);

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
							Quên mật khẩu
						</Typography>
						<Typography variant="body1" color="text.secondary">
							{activeStep === 0 ? "Nhập email để nhận mã OTP" : "Nhập mã OTP và mật khẩu mới"}
						</Typography>
					</Box>

					<Stepper activeStep={activeStep} sx={{ mb: 4 }}>
						{steps.map((label, index) => (
							<Step key={label}>
								<StepLabel>{label}</StepLabel>
							</Step>
						))}
					</Stepper>

					{activeStep === 0 && renderEmailForm()}
					{activeStep === 1 && renderResetForm()}

					<Box sx={{ textAlign: "center", mt: 3 }}>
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

export default ForgotPasswordPage;
