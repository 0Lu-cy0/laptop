import api from "./api";
import { LoginRequest, RegisterRequest, AuthResponse } from "../types";

export const authService = {
	login: async (credentials: LoginRequest): Promise<AuthResponse> => {
		const response = await api.post("/auth/v1/login", credentials);
		// Check if API returns success: false instead of HTTP error
		if (response.data.success === false) {
			throw new Error(response.data.message || "Login failed");
		}
		return response.data;
	},

	register: async (userData: RegisterRequest): Promise<AuthResponse> => {
		const response = await api.post("/auth/v1/register", userData);
		// Check if API returns success: false instead of HTTP error
		if (response.data.success === false) {
			throw new Error(response.data.message || "Registration failed");
		}
		return response.data;
	},

	logout: async (): Promise<void> => {
		await api.post("/auth/v1/logout");
	},

	refreshToken: async (): Promise<AuthResponse> => {
		const response = await api.post("/auth/v1/refresh");
		return response.data;
	},

	forgotPassword: async (email: string): Promise<any> => {
		const response = await api.post("/auth/v1/forgot-password", { email });
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to send OTP");
		}
		return response.data;
	},

	resetPassword: async (email: string, otp: string, password: string): Promise<any> => {
		const response = await api.post("/auth/v1/reset-password", {
			email,
			otp,
			password,
		});
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to reset password");
		}
		return response.data;
	},

	googleLogin: async (idToken: string): Promise<AuthResponse> => {
		const response = await api.post("/auth/v1/google", { idToken });
		return response.data;
	},
};
