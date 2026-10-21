import { CookieOptions, Request, Response } from "express";
import AuthService from "../services/auth.service";
import { LoginReq } from "../dto/req/login.req";
import { RegisterReq } from "../dto/req/register.req";
import { ForgotPasswordReq } from "../dto/req/forgotpassword.req";
import { ResetPasswordReq } from "../dto/req/resetpassword.req";
import ApiResponse from "../dto/res/api.response";
import { LoginRes } from "../dto/res/login.response";

// Cookie options
const cookieOptions: CookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "strict",
	path: "/",
};

const accessTokenCookieOptions: CookieOptions = {
	...cookieOptions,
	maxAge: 1 * 24 * 60 * 1000,
};

const refreshTokenCookieOptions: CookieOptions = {
	...cookieOptions,
	maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

class AuthController {
	private _setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
		res.cookie("accessToken", accessToken, accessTokenCookieOptions);
		res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions);
	}

	private _clearAuthCookies(res: Response) {
		// Clear cookies on root and refresh path to avoid duplicates
		res.clearCookie("accessToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/api/auth/refresh" });
	}

	// Use arrow functions to bind `this`
	login = async (req: Request, res: Response) => {
		const loginDto = req.body as LoginReq;
		const { user, accessToken, refreshToken } = await AuthService.login(loginDto);

		this._setAuthCookies(res, accessToken, refreshToken);

		// Map to LoginRes DTO
		const loginRes = new LoginRes();
		loginRes.accountStatus = user.accountStatus;
		loginRes.role = user.role;

		// Return standardized response with LoginRes
		return res.status(200).json(new ApiResponse(true, "Login successful", 200, undefined, loginRes));
	};

	register = async (req: Request, res: Response) => {
		const registerDto = req.body as RegisterReq;
		const user = await AuthService.register(registerDto);
		// Return standardized response
		return res.status(201).json(new ApiResponse(true, "Registration successful", 201, undefined, user));
	};

	// POST /api/auth/logout
	logout = async (req: Request, res: Response) => {
		// Read token from HTTP-only cookie
		const token = req.cookies?.accessToken as string | undefined;
		if (!token) {
			return res.status(400).json(new ApiResponse(false, "No access token in cookies", 400));
		}
		// Blacklist token
		await AuthService.logout({ token });

		// Clear cookies
		this._clearAuthCookies(res);
		return res.status(200).json(new ApiResponse(true, "Logout successful", 200));
	};

	// POST /api/auth/refresh
	refresh = async (req: Request, res: Response) => {
		// Read refresh token from cookie or request body
		let oldRefreshToken = req.cookies?.refreshToken as string | undefined;
		// Fallback to JSON body
		if (!oldRefreshToken && (req.body as any).token) {
			oldRefreshToken = (req.body as any).token;
		}
		if (!oldRefreshToken) {
			return res.status(401).json(new ApiResponse(false, "No refresh token provided", 401));
		}
		// Issue new tokens
		const { accessToken, refreshToken } = await AuthService.refreshToken(oldRefreshToken);

		// Clear old cookies to prevent duplicates
		this._clearAuthCookies(res);
		// Set cookies for new tokens
		this._setAuthCookies(res, accessToken, refreshToken);

		return res.status(200).json(new ApiResponse(true, "Token refreshed", 200));
	};

	// POST /api/auth/forgot-password
	forgotPassword = async (req: Request, res: Response) => {
		const forgotPasswordDto = req.body as ForgotPasswordReq;
		const result = await AuthService.forgotPassword(forgotPasswordDto);
		return res.status(200).json(new ApiResponse(true, result.message, 200));
	};

	// POST /api/auth/reset-password
	resetPassword = async (req: Request, res: Response) => {
		const resetPasswordDto = req.body as ResetPasswordReq;
		const result = await AuthService.resetPassword(resetPasswordDto);
		return res.status(200).json(new ApiResponse(true, result.message, 200));
	};

	// POST /api/auth/google
	googleLogin = async (req: Request, res: Response) => {
		const { idToken } = req.body as { idToken?: string };
		if (!idToken) return res.status(400).json(new ApiResponse(false, "idToken is required", 400));

		const { user, accessToken, refreshToken } = await AuthService.googleLogin(idToken);

		this._setAuthCookies(res, accessToken, refreshToken);

		const loginRes = new LoginRes();
		loginRes.accountStatus = user.accountStatus;
		loginRes.role = user.role;

		return res.status(200).json(new ApiResponse(true, "Login with Google successful", 200, undefined, loginRes));
	};
}

export default new AuthController();
