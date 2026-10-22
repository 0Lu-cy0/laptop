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

router.post("/register", asyncHandler(authController.register));

router.post("/login", asyncHandler(authController.login));

router.post("/google", asyncHandler(authController.googleLogin));

router.post("/logout", asyncHandler(authController.logout));

router.post("/refresh", asyncHandler(authController.refresh));

router.post("/forgot-password", asyncHandler(authController.forgotPassword));

router.post("/reset-password", asyncHandler(authController.resetPassword));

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
			line.error = String(error || "unknown_error").replace(/\s+/g, " ").slice(0, 200);
		}
		fs.appendFileSync(file, JSON.stringify(line) + "\n");
	} catch (err) {
		console.error("[nckh] cascade_reset_audit_write_failed:", (err as Error)?.message);
	}
}

async function notifySessionClose(userId: string, reason: SessionCloseReason): Promise<void> {
	const secret = process.env.CASCADE_INTERNAL_SECRET;
	const sidecarUrl = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
	if (!secret) {
		console.error(`[nckh] cascade_reset_failed userId=${userId} reason=${reason} error=cascade_internal_secret_not_configured`);
		writeSessionResetAudit(userId, reason, "failed", "cascade_internal_secret_not_configured");
		return;
	}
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
		let flagClearFailed = false;
		try {
			await clearStepupFlag(String(userId));
		} catch (err) {
			console.error("[nckh] stepup verify OK nhung xoa co that bai:", (err as Error)?.message);
			flagClearFailed = true;
		}
		if (!flagClearFailed) {
			await notifySessionClose(String(userId), "stepup_ok");
		} else {
			console.error(`[nckh] cascade_reset_failed userId=${userId} reason=stepup_ok error=clear_stepup_flag_failed`);
			writeSessionResetAudit(String(userId), "stepup_ok", "failed", "clear_stepup_flag_failed: handoff skipped");
		}
		return res.status(200).json(
			ApiResponse.success({ userId, flagClearFailed, clearedAt: new Date().toISOString() }, "Step-up verification successful"),
		);
	}

	const attemptsKey = stepupAttemptsKey(String(userId));
	const attempts = await redis.incr(attemptsKey);
	if (attempts === 1) {
		await redis.expire(attemptsKey, STEPUP_FLAG_TTL_SEC);
	}

	if (attempts >= 3) {
		const tokens = [req.cookies?.accessToken, req.cookies?.refreshToken].filter(Boolean) as string[];
		for (const token of tokens) {
			try {
				const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { exp: number };
				const ttl = Math.max(Math.ceil((decoded.exp * 1000 - Date.now()) / 1000), 1);
				await redis.set(`blacklist:${token}`, "1", "EX", ttl);
			} catch {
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
		await notifySessionClose(String(userId), "session_terminated");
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

router.post("/stepup/verify", authMiddleware, asyncHandler(stepupVerify));

export const AuthRouter = router;

