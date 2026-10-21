import { AppDataSource } from "../config/database";
import { User } from "../entities/User";
import * as bcrypt from "bcryptjs";
import jwt, { Secret } from "jsonwebtoken";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { LoginReq } from "../dto/req/login.req";
import { RegisterReq } from "../dto/req/register.req";
import { ForgotPasswordReq } from "../dto/req/forgotpassword.req";
import { ResetPasswordReq } from "../dto/req/resetpassword.req";
import { VALIDATION } from "../utils/validation/field.validation";
import { UserUtils } from "../utils/validation/convertUsername";
import cacheService from "../services/cache.service";
import emailService from "../services/email.service";
import { TokenReq } from "../dto/req/token";
import axios from "axios";
import { notificationService } from "./notification.service";

class AuthService {
	private userRepo = AppDataSource.getRepository(User);

	async register(dto: RegisterReq) {
		// Validate and create new user
		const { firstName, lastName, password, phoneNumber, email } = dto;
		VALIDATION.isRequired(firstName, "First name");
		VALIDATION.isRequired(lastName, "Last name");
		VALIDATION.isRequired(phoneNumber, "Phone number");
		VALIDATION.isRequired(email, "Email");
		VALIDATION.isEmail(email);
		VALIDATION.isPasswordStrong(password);
		const existing = await this.userRepo.findOneBy({ email });
		if (existing) throw new ApiException(ErrorCode.BAD_REQUEST, "Email already in use");
		const userName = UserUtils.generateBaseUsername(firstName);
		const fullName = `${firstName} ${lastName}`;
		if (await this.userRepo.findOneBy({ phoneNumber: String(phoneNumber) })) {
			throw new ApiException(ErrorCode.VALIDATION_PhoneNumber);
		}
		const hashedPassword = await bcrypt.hash(password, 10);
		const user = this.userRepo.create({ ...dto, userName, fullName, password: hashedPassword });
		const savedUser = await this.userRepo.save(user);

		// Send welcome notification (don't fail registration if this fails)
		try {
			await notificationService.createWelcomeNotification(savedUser.id, savedUser.fullName);
		} catch (error) {
			console.error("Failed to send welcome notification:", error);
		}

		const { password: _, ...userData } = savedUser;
		return userData;
	}

	async login(dto: LoginReq) {
		const { email, password } = dto;
		console.log("🔍 Login attempt:", { email, password: "***" });

		if (!email || !password) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Email and password are required");
		}

		const user = await this.userRepo.findOneBy({ email });

		if (!user) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Invalid credentials");
		}

		// Kiểm tra trạng thái user trước khi cho phép đăng nhập
		switch (user.accountStatus) {
			case "blocked":
				console.log(`🚫 Blocked user login attempt: ${email}`);
				throw new ApiException(
					ErrorCode.FORBIDDEN,
					"Your account has been blocked. Please contact support.",
				);

			case "inactive":
				console.log(`⏸️ Inactive user login attempt: ${email}`);
				throw new ApiException(ErrorCode.FORBIDDEN, "Your account is inactive. Please contact support.");

			case "pending":
				console.log(`⏳ Pending user login attempt: ${email}`);
				throw new ApiException(
					ErrorCode.FORBIDDEN,
					"Your account is pending verification. Please verify your email.",
				);

			case "active":
				// User is active - continue with login
				console.log(`✅ Active user login: ${email}`);
				break;

			default:
				console.log(`❓ Unknown status user login attempt: ${email} - ${user.accountStatus}`);
				throw new ApiException(ErrorCode.FORBIDDEN, "Invalid account status. Please contact support.");
		}

		const passwordMatch = await bcrypt.compare(password, user.password);
		console.log("🔍 Password match:", passwordMatch);

		if (!passwordMatch) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Invalid credentials");
		}
		const { password: _, ...userData } = user;

		// Generate tokens với userId và role
		const { accessToken, refreshToken } = this._generateTokens(user.id, user.email, user.role);
		return { user: userData, accessToken, refreshToken };
	}

	private _generateTokens(userId: string, email: string, role: string) {
		const secret: jwt.Secret = process.env.JWT_SECRET!;
		if (!secret) throw new ApiException(ErrorCode.INTERNAL_ERROR, "JWT secret not configured");

		const accessExpiresIn = process.env.JWT_EXPIRATION || "15m";
		const refreshExpiresIn = process.env.JWT_REFRESH_EXPIRATION || "7d";

		// Thêm role vào payload
		const payload = { userId, email, role };

		console.log("🔍 JWT Config:", { accessExpiresIn, refreshExpiresIn });

		const accessToken = jwt.sign(payload, secret, { expiresIn: accessExpiresIn } as jwt.SignOptions);
		const refreshToken = jwt.sign(payload, secret, { expiresIn: refreshExpiresIn } as jwt.SignOptions);

		console.log("🔍 Generated tokens for:", payload.email);

		return { accessToken, refreshToken };
	}

	async logout(dto: TokenReq) {
		const { token } = dto;
		if (!token) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Token is required");
		}
		try {
			const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { exp: number };
			const ttl = Math.max(Math.ceil((decoded.exp * 1000 - Date.now()) / 1000), 0);
			await cacheService.set(`blacklist:${token}`, true, ttl);
		} catch (err) {
			throw new ApiException(ErrorCode.INTERNAL_ERROR, "Failed to logout");
		}
	}

	/**
	 * Refresh tokens using a valid refresh token
	 */
	async refreshToken(oldRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
		if (!oldRefreshToken) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Refresh token is required");
		}
		// Verify the refresh token
		let payload: any;
		try {
			payload = jwt.verify(oldRefreshToken, process.env.JWT_SECRET!) as {
				userId: string;
				email: string;
				role: string;
				exp: number;
			};
		} catch (err) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Invalid refresh token");
		}
		// Check if refresh token is blacklisted
		const isBlack = await cacheService.exists(`blacklist:${oldRefreshToken}`);
		if (isBlack) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Refresh token has been revoked");
		}
		// Blacklist the old refresh token so it's single-use
		const ttlOld = Math.max(Math.ceil((payload.exp * 1000 - Date.now()) / 1000), 0);
		await cacheService.set(`blacklist:${oldRefreshToken}`, true, ttlOld);

		// Issue new tokens với đầy đủ thông tin từ payload
		return this._generateTokens(payload.userId, payload.email, payload.role);
	}

	async forgotPassword(dto: ForgotPasswordReq) {
		if (!dto || !dto.email) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "Email is required");
		}
		const { email } = dto;
		const user = await this.userRepo.findOneBy({ email });
		if (!user) {
			throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
		}

		// Generate a 6-digit OTP
		const otp = Math.floor(100000 + Math.random() * 900000).toString();

		//otp 60 seconds
		const redisKey = `reset-otp:${email}`;
		await cacheService.set(redisKey, otp, 60);

		// Send OTP to user's email
		await emailService.sendPasswordResetOTP(email, otp);

		return { message: "OTP has been sent to your email." };
	}

	async resetPassword(dto: ResetPasswordReq) {
		const { email, otp, password } = dto;

		// Validate new password
		VALIDATION.isPasswordStrong(password);

		// Verify OTP
		const redisKey = `reset-otp:${email}`;
		const storedOtp = await cacheService.get(redisKey);

		if (!storedOtp || storedOtp !== otp) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Invalid or expired OTP");
		}

		const user = await this.userRepo.findOneBy({ email });
		if (!user) {
			// This should ideally not happen if the forgot password flow was followed
			throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
		}

		// Hash new password and update user
		user.password = await bcrypt.hash(password, 10);
		await this.userRepo.save(user);

		// Delete the OTP from Redis so it can't be reused
		await cacheService.del(redisKey);

		return { message: "Password has been reset successfully." };
	}

	// Google sign-in using id_token from client
	async googleLogin(idToken: string) {
		if (!idToken) throw new ApiException(ErrorCode.BAD_REQUEST, "idToken is required");

		// Verify token with Google's tokeninfo endpoint
		let tokenInfo: any;
		try {
			const resp = await axios.get("https://oauth2.googleapis.com/tokeninfo", {
				params: { id_token: idToken },
			});
			tokenInfo = resp.data;
		} catch (err) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Invalid Google id token");
		}

		// tokenInfo contains: email, email_verified, name, picture, sub, aud
		if (
			!tokenInfo ||
			!tokenInfo.email ||
			(tokenInfo.email_verified !== "true" && tokenInfo.email_verified !== true)
		) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Google account email not verified");
		}

		// Optional: validate audience if GOOGLE_CLIENT_ID provided
		if (process.env.GOOGLE_CLIENT_ID && String(tokenInfo.aud) !== process.env.GOOGLE_CLIENT_ID) {
			console.warn("Google token aud mismatch", {
				expected: process.env.GOOGLE_CLIENT_ID,
				got: tokenInfo.aud,
			});
		}

		const email = tokenInfo.email as string;
		let user = await this.userRepo.findOneBy({ email });

		if (!user) {
			// Create new user
			const userName = UserUtils.generateBaseUsername(tokenInfo.name || email.split("@")[0]);
			const fullName = tokenInfo.name || "";
			const randomPassword = Math.random().toString(36).slice(-12);
			const hashedPassword = await bcrypt.hash(randomPassword, 10);
			user = this.userRepo.create({
				userName,
				fullName,
				email,
				password: hashedPassword,
				avatar: tokenInfo.picture,
			});
			await this.userRepo.save(user);
		}

		const { password: _, ...userData } = user;
		const { accessToken, refreshToken } = this._generateTokens(user.id, user.email, user.role);
		return { user: userData, accessToken, refreshToken };
	}
}

export default new AuthService();
