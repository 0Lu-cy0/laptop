// src/middleware/stepupGate.ts
// Cong step-up (S9, SPEC Tich hop YC4 v4): chan 3 route nhay cam khi phien cua user
// co co step-up do cascade gan (BLOCK). Gan SAU authMiddleware, TRUOC controller.
//
// RC-5: JWT payload cua testbed la {userId, email, role} -> MOI key Redis phai dung
// req.user.userId. Doc sai truong -> key "nckh:stepup:undefined" (TC-17 kiem).
// RC-4: co gan theo USER (khong theo session) — logout/idle KHONG xoa co; chi xoa
// khi step-up OK / admin unflag / admin ban / TTL 24h.
//
// D3 (fail-open): Redis loi/timeout -> cho qua (next()) + log, KHONG bao gio chan
// request vi loi ha tang. Khong tu dong chan nguoi dung: he thong khong auto-block.
import { Request, Response, NextFunction } from "express";
import RedisConfig from "../config/redisClien";

/** TTL co step-up: 24h (backstop, RC-4). */
export const STEPUP_FLAG_TTL_SEC = 86400;

const REDIS_OP_TIMEOUT_MS = 1000; // S9: doc co timeout 1000ms -> fail-open

export const stepupFlagKey = (userId: string) => `nckh:stepup:${userId}`;
export const stepupAttemptsKey = (userId: string) => `nckh:stepup:attempts:${userId}`;
export const flaggedSessionsKey = () => "nckh:flagged_sessions";
export const flaggedDetailKey = (sessionId: string) => `nckh:flagged:${sessionId}`;
export const userSessionsKey = (userId: string) => `nckh:user_sessions:${userId}`;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
	return Promise.race([
		p,
		new Promise<T>((_, reject) => setTimeout(() => reject(new Error("redis_timeout")), ms)),
	]);
}

/**
 * Gan co step-up cho user khi cascade tra BLOCK (S8). Goi tu cascadeScoring.
 * Ghi: SET co (TTL 24h) + SADD session vao flagged set + HSET chi tiet + index
 * user->sessions de unflag/ban don dep duoc.
 */
export async function setStepupFlag(
	userId: string,
	sessionId: string,
	detail: Record<string, string>,
): Promise<void> {
	const redis = RedisConfig.getInstance();
	const pipeline = redis.pipeline();
	pipeline.set(stepupFlagKey(userId), sessionId, "EX", STEPUP_FLAG_TTL_SEC);
	pipeline.sadd(flaggedSessionsKey(), sessionId);
	pipeline.hset(flaggedDetailKey(sessionId), detail);
	pipeline.expire(flaggedDetailKey(sessionId), STEPUP_FLAG_TTL_SEC);
	pipeline.sadd(userSessionsKey(userId), sessionId);
	pipeline.expire(userSessionsKey(userId), STEPUP_FLAG_TTL_SEC);
	await withTimeout(pipeline.exec(), REDIS_OP_TIMEOUT_MS);
}

/**
 * Xoa co step-up cua user: step-up OK / admin unflag / admin ban (RC-4).
 * Xoa: co + attempts + session cua user khoi flagged set + detail hashes + index.
 */
export async function clearStepupFlag(userId: string): Promise<void> {
	const redis = RedisConfig.getInstance();
	const sessionIds: string[] = await withTimeout(
		redis.smembers(userSessionsKey(userId)),
		REDIS_OP_TIMEOUT_MS,
	);
	const pipeline = redis.pipeline();
	pipeline.del(stepupFlagKey(userId));
	pipeline.del(stepupAttemptsKey(userId));
	pipeline.del(userSessionsKey(userId));
	if (sessionIds.length > 0) {
		pipeline.srem(flaggedSessionsKey(), ...sessionIds);
		for (const sid of sessionIds) pipeline.del(flaggedDetailKey(sid));
	}
	await withTimeout(pipeline.exec(), REDIS_OP_TIMEOUT_MS);
}

async function readFlag(userId: string): Promise<string | null> {
	const redis = RedisConfig.getInstance();
	// Retry 1 lan (S9 duong 4), sau do fail-open.
	try {
		return await withTimeout(redis.get(stepupFlagKey(userId)), REDIS_OP_TIMEOUT_MS);
	} catch (err1) {
		try {
			return await withTimeout(redis.get(stepupFlagKey(userId)), REDIS_OP_TIMEOUT_MS);
		} catch (err2) {
			const code = (err2 as Error)?.message === "redis_timeout" ? "stepup_check_timeout" : "stepup_check_error";
			console.error(`[nckh] ${code}: fail-open next() (userId=${userId})`);
			throw err2;
		}
	}
}

export const stepupGate = async (req: Request, res: Response, next: NextFunction) => {
	try {
		// RC-5: dung req.user.userId — KHONG .id hay .user_id.
		const userId = (req as any).user?.userId;
		if (!userId) {
			return res.status(401).json({ message: "Unauthorized" });
		}

		let flag: string | null;
		try {
			flag = await readFlag(String(userId));
		} catch {
			// Redis loi/timeout -> fail-open (D3): cho qua, khong chan vi loi ha tang.
			return next();
		}

		if (flag) {
			console.log(`[nckh] stepup_required_hit userId=${userId} session=${flag}`);
			return res.status(401).json({
				code: "STEPUP_REQUIRED",
				message: "Xac thuc lai de tiep tuc hanh dong nhay cam nay.",
			});
		}
		return next();
	} catch {
		// Bat ky loi khong ngo truoc nao -> fail-open, khong chan request.
		return next();
	}
};

export default stepupGate;
