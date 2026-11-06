import { Request, Response, NextFunction } from "express";
import RedisConfig from "../config/redisClien";

export const STEPUP_FLAG_TTL_SEC = 86400;

const REDIS_OP_TIMEOUT_MS = 1000;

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

// [2026-11-06] Cascade chi la bang danh gia (user chot 19/10, Panel V1.2):
// BLOCK chi ghi lai phien bi gan co cho admin doi soat thu cong, KHONG dat
// co step-up (khong bat nhap lai mat khau). Ham cu setStepupFlag vua dat co
// vua ghi flagged-session; nay chi con phan ghi. Co step-up
// (nckh:stepup:<userId>) khong con duoc set o bat cu dau — stepupGate chi
// kich hoat khi co ton tai nen tro thanh dead code cho toi khi duoc don.
export async function recordFlaggedSession(
	userId: string,
	sessionId: string,
	detail: Record<string, string>,
): Promise<void> {
	const redis = RedisConfig.getInstance();
	const cleanedDetail: Record<string, string> = {};
	for (const [key, value] of Object.entries(detail)) {
		if (value !== "") cleanedDetail[key] = value;
	}
	const pipeline = redis.pipeline();
	pipeline.sadd(flaggedSessionsKey(), sessionId);
	pipeline.hset(flaggedDetailKey(sessionId), cleanedDetail);
	pipeline.expire(flaggedDetailKey(sessionId), STEPUP_FLAG_TTL_SEC);
	pipeline.sadd(userSessionsKey(userId), sessionId);
	pipeline.expire(userSessionsKey(userId), STEPUP_FLAG_TTL_SEC);
	await withTimeout(pipeline.exec(), REDIS_OP_TIMEOUT_MS);
}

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
		const userId = (req as any).user?.userId;
		if (!userId) {
			return res.status(401).json({ message: "Unauthorized" });
		}

		let flag: string | null;
		try {
			flag = await readFlag(String(userId));
		} catch {
			return next();
		}

		if (flag) {
			return res.status(401).json({
				code: "STEPUP_REQUIRED",
				message: "Xac thuc lai de tiep tuc hanh dong nhay cam nay.",
			});
		}
		return next();
	} catch {
		return next();
	}
};

export default stepupGate;
