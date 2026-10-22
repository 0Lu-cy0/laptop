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

interface FlaggedSession {
	session_id: string;
	user_id: string | null;
	s1: number | null;
	s2: number | null;
	level: string | null;
	endpoint: string | null;
	ts: string | null;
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
		const { sessions, fallback } = await listFlagged();
		return res
			.status(200)
			.json(ApiResponse.success({ sessions, fallback }, "Flagged sessions retrieved"));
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
