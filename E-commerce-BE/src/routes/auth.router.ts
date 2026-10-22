import { Router } from "express";
import fs from "fs";
import path from "path";
import authController from "../controllers/auth.controller";
import asyncHandler from "../utils/asyncHandler";
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AppDataSource from "../config/database";
import { User } from "../entities/User";
import RedisConfig from "../config/redisClien";
import ApiResponse from "../dto/res/api.response";
import { authMiddleware } from "../middleware/auth.middleware";
import { stepupAttemptsKey, clearStepupFlag, STEPUP_FLAG_TTL_SEC } from "../middleware/stepupGate";

const router = Router();

/**
 * @swagger
 * /auth/v1/register:
 *   post:
 *     summary: Đăng ký tài khoản mới
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: Đăng ký thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Dữ liệu không hợp lệ
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/register", asyncHandler(authController.register));

/**
 * @swagger
 * /auth/v1/login:
 *   post:
 *     summary: Đăng nhập
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Đăng nhập thành công
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *         headers:
 *           Set-Cookie:
 *             schema:
 *               type: string
 *               example: accessToken=xxx; HttpOnly; refreshToken=yyy; HttpOnly
 *       401:
 *         description: Email hoặc mật khẩu không đúng
 */
router.post("/login", asyncHandler(authController.login));

/**
 * @swagger
 * /auth/v1/google:
 *   post:
 *     summary: Đăng nhập bằng Google (idToken từ client)
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idToken]
 *             properties:
 *               idToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Đăng nhập thành công
 */
router.post("/google", asyncHandler(authController.googleLogin));

/**
 * @swagger
 * /auth/v1/logout:
 *   post:
 *     summary: Đăng xuất
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *                 description: Access token hoặc refresh token
 *     responses:
 *       200:
 *         description: Đăng xuất thành công
 */
router.post("/logout", asyncHandler(authController.logout));

/**
 * @swagger
 * /auth/v1/refresh:
 *   post:
 *     summary: Làm mới access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token mới được tạo thành công
 */
router.post("/refresh", asyncHandler(authController.refresh));

/**
 * @swagger
 * /auth/v1/forgot-password:
 *   post:
 *     summary: Yêu cầu reset mật khẩu
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Gửi OTP thành công
 *       404:
 *         description: Không tìm thấy người dùng
 */
router.post("/forgot-password", asyncHandler(authController.forgotPassword));

/**
 * @swagger
 * /auth/v1/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu bằng OTP
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               otp:
 *                 type: string
 *                 description: Mã OTP gồm 6 chữ số
 *               password:
 *                 type: string
 *                 format: password
 *                 description: Mật khẩu mới
 *     responses:
 *       200:
 *         description: Mật khẩu đã được đặt lại thành công
 *       401:
 *         description: OTP không hợp lệ hoặc đã hết hạn
 */
router.post("/reset-password", asyncHandler(authController.resetPassword));

/**
 * YC4 attempt 2 - D7(b) handoff Node -> sidecar: dong phien engine cua user
 * (SPEC v1.2 muc 1.3 S9-D7 + 1.4; ADR-YC4-06, ND-1=(ii)). Helper NOI BO trong
 * chinh file nay (vi tri da chot tai muc 3A) - chi duoc goi tu stepupVerify:
 * (i) verify dung mat khau + clearStepupFlag thanh cong -> "stepup_ok";
 * (ii) nhanh SESSION_TERMINATED (sai 3 lan) -> "session_terminated".
 * Moi loi handoff (timeout/sidecar chet/403/thieu bi mat) KHONG throw ra
 * handler: ghi log cascade_reset_failed + audit result=failed; response cua
 * verify/SESSION_TERMINATED giu nguyen tuyet doi.
 */
type SessionCloseReason = "stepup_ok" | "session_terminated";

function sessionResetAuditFile(): string {
	return path.resolve(process.cwd(), "logs/nckh_session_reset_audit.jsonl");
}

function writeSessionResetAudit(
	userId: string,
	reason: SessionCloseReason,
	result: "ok" | "failed",
	error?: string,
): void {
	try {
		const file = sessionResetAuditFile();
		fs.mkdirSync(path.dirname(file), { recursive: true });
		const line: Record<string, unknown> = {
			ts: new Date().toISOString(),
			user_id: userId,
			reason,
			result,
		};
		if (result === "failed") {
			// error rut gon, KHONG chua bi mat/token.
			line.error = String(error || "unknown_error").replace(/\s+/g, " ").slice(0, 200);
		}
		fs.appendFileSync(file, JSON.stringify(line) + "\n");
	} catch (err) {
		console.error("[nckh] cascade_reset_audit_write_failed:", (err as Error)?.message);
	}
}

async function notifySessionClose(userId: string, reason: SessionCloseReason): Promise<void> {
	// LAZY env: doc CASCADE_INTERNAL_SECRET + NCKH_SIDECAR_URL TAI THOI DIEM GOI,
	// khong doc o top-level module - BE nap dotenv (server.ts) SAU chuoi import,
	// hang top-level co the dong bang truoc khi .env duoc nap.
	const secret = process.env.CASCADE_INTERNAL_SECRET;
	const sidecarUrl = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
	if (!secret) {
		console.error(`[nckh] cascade_reset_failed userId=${userId} reason=${reason} error=cascade_internal_secret_not_configured`);
		writeSessionResetAudit(userId, reason, "failed", "cascade_internal_secret_not_configured");
		return;
	}
	// Cung mau HTTP voi cascadeScoring.ts (fetch + AbortSignal.timeout);
	// SPEC 1.4: timeout 2000ms, retry toi da 1 lan (delay 100ms nhu S2).
	let lastError = "unknown_error";
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await fetch(`${sidecarUrl}/v1/session/close`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"x-cascade-internal-secret": secret,
				},
				body: JSON.stringify({ user_id: userId, reason }),
				signal: AbortSignal.timeout(2000),
			});
			if (!res.ok) {
				throw new Error(`sidecar_bad_status:${res.status}`);
			}
			writeSessionResetAudit(userId, reason, "ok");
			console.log(`[nckh] cascade_session_close_ok userId=${userId} reason=${reason}`);
			return;
		} catch (err) {
			lastError =
				(err as Error)?.name === "TimeoutError" || (err as Error)?.name === "AbortError"
					? "sidecar_timeout"
					: (err as Error)?.message || "sidecar_unreachable";
			if (attempt === 0) {
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
		}
	}
	console.error(`[nckh] cascade_reset_failed userId=${userId} reason=${reason} error=${lastError}`);
	writeSessionResetAudit(userId, reason, "failed", lastError);
}

/**
 * YC4 (S9): POST /api/auth/v1/stepup/verify — xac thuc lai mat khau hien tai
 * de go co step-up do cascade gan (BLOCK).
 *  - Dung mat khau hien tai (bcrypt.compare) -> DEL co + SREM flagged set -> 200.
 *  - Sai -> INCR nckh:stepup:attempts:<userId>; du 3 lan -> HUY PHIEN:
 *    blacklist ca accessToken + refreshToken trong Redis, xoa cookie,
 *    401 { code: "SESSION_TERMINATED" }.
 *  - Thieu currentPassword -> 400. Route nay can auth (req.user.userId — RC-5).
 */
async function stepupVerify(req: Request, res: Response) {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(ApiResponse.error("Unauthorized", 401));
	}
	const { currentPassword } = (req.body || {}) as { currentPassword?: string };
	if (!currentPassword) {
		return res.status(400).json(ApiResponse.error("currentPassword is required", 400));
	}

	const userRepo = AppDataSource.getRepository(User);
	const user = await userRepo.findOneBy({ id: String(userId) });
	if (!user) {
		return res.status(404).json(ApiResponse.error("User not found", 404));
	}

	const redis = RedisConfig.getInstance();
	const ok = await bcrypt.compare(currentPassword, user.password);

	if (ok) {
		// S9 duong (6): DEL co loi van tra 200 kem flag_clear_failed de admin doi soat.
		let flagClearFailed = false;
		try {
			await clearStepupFlag(String(userId));
		} catch (err) {
			console.error("[nckh] stepup verify OK nhung xoa co that bai:", (err as Error)?.message);
			flagClearFailed = true;
		}
		// D7(b)(i): verify dung + xoa co thanh cong -> bao sidecar dong phien
		// engine (phuc hoi ca phien, ND-1=(ii)). Xoa co LOI -> KHONG goi handoff
		// lan do; ghi audit failed theo SPEC 1.3 S9-D7(b)(i).
		if (!flagClearFailed) {
			await notifySessionClose(String(userId), "stepup_ok");
		} else {
			console.error(`[nckh] cascade_reset_failed userId=${userId} reason=stepup_ok error=clear_stepup_flag_failed`);
			writeSessionResetAudit(String(userId), "stepup_ok", "failed", "clear_stepup_flag_failed: handoff skipped");
		}
		console.log(`[nckh] stepup_verify_ok userId=${userId}`);
		return res.status(200).json(
			ApiResponse.success({ userId, flagClearFailed, clearedAt: new Date().toISOString() }, "Step-up verification successful"),
		);
	}

	// Sai mat khau: dem so lan (INCR nguyen tu — S9 duong 7).
	const attemptsKey = stepupAttemptsKey(String(userId));
	const attempts = await redis.incr(attemptsKey);
	if (attempts === 1) {
		await redis.expire(attemptsKey, STEPUP_FLAG_TTL_SEC);
	}
	console.log(`[nckh] stepup_verify_fail userId=${userId} attempts=${attempts}`);

	if (attempts >= 3) {
		// Huy phien: blacklist ca access + refresh token, xoa cookie.
		const tokens = [req.cookies?.accessToken, req.cookies?.refreshToken].filter(Boolean) as string[];
		for (const token of tokens) {
			try {
				const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { exp: number };
				const ttl = Math.max(Math.ceil((decoded.exp * 1000 - Date.now()) / 1000), 1);
				await redis.set(`blacklist:${token}`, "1", "EX", ttl);
			} catch {
				/* best effort — S9 handoff: log admin, thu lai 1 lan */
				try {
					await redis.set(`blacklist:${token}`, "1", "EX", 900);
				} catch (err) {
					console.error("[nckh] blacklist token that bai:", (err as Error)?.message);
				}
			}
		}
		res.clearCookie("accessToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/" });
		res.clearCookie("refreshToken", { path: "/api/auth/refresh" });
		try {
			await clearStepupFlag(String(userId));
		} catch (err) {
			console.error("[nckh] xoa co sau khi huy phien that bai:", (err as Error)?.message);
		}
		// D7(b)(ii): huy phien phia Node -> dong luon phien engine cung luc
		// (SPEC 1.3 S9-D7: dang nhap lai trong gap 1800s bat dau tu phien engine
		// moi, khong dinh latch cu).
		await notifySessionClose(String(userId), "session_terminated");
		console.log(`[nckh] session_terminated userId=${userId} (sai mat khau step-up 3 lan)`);
		return res.status(401).json({
			code: "SESSION_TERMINATED",
			message: "Phien lam viec da bi huy do xac thuc lai that bai 3 lan. Vui long dang nhap lai.",
		});
	}

	return res.status(401).json({
		code: "STEPUP_FAILED",
		message: "Mat khau khong dung.",
		attemptsLeft: 3 - attempts,
	});
}

/**
 * @swagger
 * /auth/v1/stepup/verify:
 *   post:
 *     summary: Xac thuc lai mat khau de go co step-up (YC4)
 *     tags: [Authentication]
 */
router.post("/stepup/verify", authMiddleware, asyncHandler(stepupVerify));

export const AuthRouter = router;

