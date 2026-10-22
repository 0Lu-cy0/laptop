import { Router, Request, Response } from "express";
import fs from "fs";
import path from "path";
import RedisConfig from "../config/redisClien";
import UserService from "../services/user.service";
import ApiResponse from "../dto/res/api.response";
import asyncHandler from "../utils/asyncHandler";
import {
	stepupFlagKey,
	flaggedSessionsKey,
	flaggedDetailKey,
	userSessionsKey,
	clearStepupFlag,
} from "../middleware/stepupGate";

const router = Router();

const DECISIONS_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_DECISION_FILE || "logs/nckh_decisions.jsonl",
);

const CASCADE_CONFIG_FILE = path.resolve(
	process.cwd(),
	"cascade-service/models/cascade_config.json",
);

interface FlaggedSession {
	session_id: string;
	user_id: string | null;
	s1: number | null;
	s2: number | null;
	level: string | null;
	endpoint: string | null;
	ts: string | null;
}

interface CascadeThresholds {
	mode: string;
	t2_low: number | null;
	t2_high: number | null;
	t2_high_first: number | null;
	streak_m: number | null;
}

const LEVEL_NAME_BY_CODE: Record<string, string> = { "0": "SAFE", "1": "WARN", "2": "BLOCK" };

export function normalizeLevel(raw: unknown): string | null {
	if (raw === null || raw === undefined) return null;
	const s = String(raw).trim();
	if (s === "") return null;
	if (LEVEL_NAME_BY_CODE[s]) return LEVEL_NAME_BY_CODE[s];
	if (/^-?\d+(\.\d+)?$/.test(s)) return null;
	return s.toUpperCase();
}

function readLastLines(file: string, n: number): string[] {
	try {
		const data = fs.readFileSync(file, "utf8");
		const lines = data.split("\n").filter((l) => l.trim().length > 0);
		return lines.slice(-n);
	} catch {
		return [];
	}
}

function writeAuditLine(obj: Record<string, unknown>): void {
	try {
		fs.appendFile(
			DECISIONS_FILE,
			JSON.stringify({ ts: new Date().toISOString(), type: "admin_action", ...obj }) + "\n",
			() => {},
		);
	} catch {
	}
}

function backfillScoresFromDecisions(sessions: FlaggedSession[]): void {
	const need = new Map<string, FlaggedSession>();
	for (const s of sessions) {
		if (s.s1 === null || s.s2 === null) need.set(s.session_id, s);
	}
	if (need.size === 0) return;
	for (const line of readLastLines(DECISIONS_FILE, 2000).reverse()) {
		if (need.size === 0) break;
		try {
			const d = JSON.parse(line);
			const target = d && d.session_id ? need.get(String(d.session_id)) : undefined;
			if (!target) continue;
			if (d.s1 != null && d.s2 != null) {
				const s1 = Number(d.s1);
				const s2 = Number(d.s2);
				if (Number.isFinite(s1) && Number.isFinite(s2)) {
					target.s1 = s1;
					target.s2 = s2;
					need.delete(target.session_id);
				}
			}
		} catch {
		}
	}
}

async function getCascadeThresholds(): Promise<CascadeThresholds | null> {
	try {
		const sidecarUrl = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
		const r = await fetch(`${sidecarUrl}/v1/health`, { signal: AbortSignal.timeout(2000) });
		if (!r.ok) return null;
		const health = (await r.json()) as { mode?: unknown };
		const mode = typeof health?.mode === "string" && health.mode !== "" ? health.mode : null;
		if (!mode) return null;
		const cfg = JSON.parse(fs.readFileSync(CASCADE_CONFIG_FILE, "utf8"));
		const th = cfg?.thresholds?.[mode];
		if (!th || typeof th !== "object") return null;
		const num = (v: unknown): number | null =>
			typeof v === "number" && Number.isFinite(v) ? v : null;
		const t2_low = num(th.t2_low);
		const t2_high = num(th.t2_high);
		const streak_m = num(th.M);
		if (t2_low === null || t2_high === null || streak_m === null) return null;
		return { mode, t2_low, t2_high, t2_high_first: num(th.t2_high_first), streak_m };
	} catch {
		return null;
	}
}

async function listFlagged(): Promise<{ sessions: FlaggedSession[]; fallback: boolean }> {
	const redis = RedisConfig.getInstance();
	try {
		const sessionIds = await redis.smembers(flaggedSessionsKey());
		const sessions: FlaggedSession[] = [];
		for (const sid of sessionIds) {
			const h = (await redis.hgetall(flaggedDetailKey(sid))) as Record<string, string>;
			sessions.push({
				session_id: sid,
				user_id: h.user_id || null,
				s1: h.s1 ? Number(h.s1) : null,
				s2: h.s2 ? Number(h.s2) : null,
				level: normalizeLevel(h.level),
				endpoint: h.endpoint || null,
				ts: h.ts || null,
			});
		}
		backfillScoresFromDecisions(sessions);
		return { sessions, fallback: false };
	} catch (err) {
		console.error("[nckh] /flagged redis failed, fallback to JSONL:", (err as Error)?.message);
		const sessions: FlaggedSession[] = [];
		const seen = new Set<string>();
		for (const line of readLastLines(DECISIONS_FILE, 500).reverse()) {
			try {
				const d = JSON.parse(line);
				if (d.type !== "decision" || d.decision !== "BLOCK" || !d.session_id || seen.has(d.session_id))
					continue;
				seen.add(d.session_id);
				sessions.push({
					session_id: d.session_id,
					user_id: d.user_id ?? null,
					s1: d.s1 ?? null,
					s2: d.s2 ?? null,
					level: normalizeLevel(d.level ?? "BLOCK"),
					endpoint: d.endpoint ?? null,
					ts: d.ts ?? null,
				});
			} catch {
			}
		}
		return { sessions, fallback: true };
	}
}

router.get(
	"/flagged",
	asyncHandler(async (_req: Request, res: Response) => {
		const [{ sessions, fallback }, thresholds] = await Promise.all([
			listFlagged(),
			getCascadeThresholds(),
		]);
		return res
			.status(200)
			.json(
				ApiResponse.success({ sessions, fallback, thresholds }, "Flagged sessions retrieved"),
			);
	}),
);

router.get(
	"/decisions",
	asyncHandler(async (req: Request, res: Response) => {
		const limit = Math.min(Math.max(parseInt((req.query.limit as string) || "50", 10) || 50, 1), 500);
		const decisions = readLastLines(DECISIONS_FILE, limit)
			.reverse()
			.map((l) => {
				try {
					const d = JSON.parse(l);
					if (d && typeof d === "object" && "level" in d) {
						d.level = normalizeLevel(d.level);
					}
					return d;
				} catch {
					return null;
				}
			})
			.filter(Boolean);
		return res.status(200).json(ApiResponse.success({ decisions }, "Decisions retrieved"));
	}),
);

router.post(
	"/unflag",
	asyncHandler(async (req: Request, res: Response) => {
		const { user_id } = (req.body || {}) as { user_id?: string };
		if (!user_id) {
			return res.status(400).json(ApiResponse.error("user_id is required", 400));
		}
		try {
			await clearStepupFlag(String(user_id));
		} catch (err) {
			console.error("[nckh] admin_unflag failed:", (err as Error)?.message);
			return res.status(500).json(ApiResponse.error("Failed to clear flag", 500));
		}
		writeAuditLine({ action: "admin_unflag", user_id });
		return res.status(200).json(ApiResponse.success({ user_id }, "Flag cleared"));
	}),
);

router.post(
	"/ban",
	asyncHandler(async (req: Request, res: Response) => {
		const { user_id } = (req.body || {}) as { user_id?: string };
		if (!user_id) {
			return res.status(400).json(ApiResponse.error("user_id is required", 400));
		}
		try {
			await UserService.updateUserStatus(String(user_id), "blocked");
		} catch (err: any) {
			const status = err?.statusCode === 404 || /not found/i.test(err?.message || "") ? 404 : 500;
			console.error(
				`[nckh] admin_ban failed user_id=${user_id} status=${status}:`,
				err?.message || err,
				err?.stack || "",
			);
			return res.status(status).json(ApiResponse.error("Failed to ban user", status));
		}
		try {
			await clearStepupFlag(String(user_id));
		} catch (err) {
			console.error("[nckh] clear flag after ban failed:", (err as Error)?.message);
		}
		writeAuditLine({ action: "admin_ban", user_id });
		return res.status(200).json(ApiResponse.success({ user_id, status: "blocked" }, "User banned"));
	}),
);

router.get(
	"/health",
	asyncHandler(async (_req: Request, res: Response) => {
		const sidecarUrl = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
		let sidecar: { ok: boolean; latency_ms?: number; detail?: string } = { ok: false };
		try {
			const t0 = Date.now();
			const r = await fetch(`${sidecarUrl}/v1/health`, { signal: AbortSignal.timeout(2000) });
			sidecar = r.ok
				? { ok: true, latency_ms: Date.now() - t0 }
				: { ok: false, detail: `status ${r.status}` };
		} catch (err) {
			sidecar = { ok: false, detail: (err as Error)?.message || "unreachable" };
		}
		let redisOk = true;
		try {
			await RedisConfig.getInstance().ping();
		} catch {
			redisOk = false;
		}
		return res.status(200).json(
			ApiResponse.success(
				{
					sidecar,
					redis: redisOk,
					cascade_enabled: (process.env.NCKH_CASCADE_ENABLED || "true").toLowerCase() !== "false",
				},
				"Security health",
			),
		);
	}),
);

export default router;
