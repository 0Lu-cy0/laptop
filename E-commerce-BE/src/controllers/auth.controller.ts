import { CookieOptions, Request, Response } from "express";
import AuthService from "../services/auth.service";
import { LoginReq } from "../dto/req/login.req";
import { RegisterReq } from "../dto/req/register.req";
import { ForgotPasswordReq } from "../dto/req/forgotpassword.req";
import { ResetPasswordReq } from "../dto/req/resetpassword.req";
import ApiResponse from "../dto/res/api.response";
import { LoginRes } from "../dto/res/login.response";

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
	maxAge: 7 * 24 * 60 * 60 * 1000,
};

class AuthController {
	private _setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
		res.cookie("accessToken", accessToken, accessTokenCookieOptions);
		res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions);
	}

	private _clearAuthCookies(res: Response) {
		res.clearCookie("accessToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/api/auth/refresh" });
	}

	login = async (req: Request, res: Response) => {
		const loginDto = req.body as LoginReq;
		const { user, accessToken, refreshToken } = await AuthService.login(loginDto);

		this._setAuthCookies(res, accessToken, refreshToken);

		const loginRes = new LoginRes();
		loginRes.accountStatus = user.accountStatus;
		loginRes.role = user.role;

		return res.status(200).json(new ApiResponse(true, "Login successful", 200, undefined, loginRes));
	};

	register = async (req: Request, res: Response) => {
		const registerDto = req.body as RegisterReq;
		const user = await AuthService.register(registerDto);
		return res.status(201).json(new ApiResponse(true, "Registration successful", 201, undefined, user));
	};

	logout = async (req: Request, res: Response) => {
		const token = req.cookies?.accessToken as string | undefined;
		if (!token) {
			return res.status(400).json(new ApiResponse(false, "No access token in cookies", 400));
		}
		await AuthService.logout({ token });

		this._clearAuthCookies(res);
		return res.status(200).json(new ApiResponse(true, "Logout successful", 200));
	};

	refresh = async (req: Request, res: Response) => {
		let oldRefreshToken = req.cookies?.refreshToken as string | undefined;
		if (!oldRefreshToken && (req.body as any)?.token) {
			oldRefreshToken = (req.body as any).token;
		}
		if (!oldRefreshToken) {
			return res.status(401).json(new ApiResponse(false, "No refresh token provided", 401));
		}
		const { accessToken, refreshToken } = await AuthService.refreshToken(oldRefreshToken);

		this._clearAuthCookies(res);
		this._setAuthCookies(res, accessToken, refreshToken);

		return res.status(200).json(new ApiResponse(true, "Token refreshed", 200));
	};

	forgotPassword = async (req: Request, res: Response) => {
		const forgotPasswordDto = req.body as ForgotPasswordReq;
		const result = await AuthService.forgotPassword(forgotPasswordDto);
		return res.status(200).json(new ApiResponse(true, result.message, 200));
	};

	resetPassword = async (req: Request, res: Response) => {
		const resetPasswordDto = req.body as ResetPasswordReq;
		const result = await AuthService.resetPassword(resetPasswordDto);
		return res.status(200).json(new ApiResponse(true, result.message, 200));
	};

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
