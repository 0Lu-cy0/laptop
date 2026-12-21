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
import { notifySessionClose } from "../nckh/sessionClose";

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
	features: Record<string, number> | string | null;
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

function backfillFromDecisions(sessions: FlaggedSession[]): void {
	const incomplete = sessions.filter(
		(s) => !s.user_id || s.s1 === null || s.s2 === null || !s.level || !s.endpoint || !s.ts || !s.features,
	);
	if (incomplete.length === 0) return;
	const byId = new Map(incomplete.map((s) => [s.session_id, s]));
	for (const line of readLastLines(DECISIONS_FILE, 5000).reverse()) {
		if (byId.size === 0) break;
		try {
			const d = JSON.parse(line);
			if (!d || !d.session_id) continue;
			const target = byId.get(String(d.session_id));
			if (!target) continue;
			if (!target.user_id && d.user_id) target.user_id = String(d.user_id);
			if (!target.endpoint && d.endpoint) target.endpoint = String(d.endpoint);
			if (!target.ts && d.ts) target.ts = String(d.ts);
			if (!target.level) target.level = normalizeLevel(d.level ?? d.decision);
			if (!target.features && d.features) target.features = d.features;
			if ((target.s1 === null || target.s2 === null) && d.s1 != null && d.s2 != null) {
				const s1 = Number(d.s1);
				const s2 = Number(d.s2);
				if (Number.isFinite(s1) && Number.isFinite(s2)) {
					target.s1 = s1;
					target.s2 = s2;
				}
			}
			if (target.user_id && target.s1 !== null && target.s2 !== null && target.level && target.endpoint && target.ts) {
				byId.delete(target.session_id);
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

async function listFlagged(): Promise<{
	sessions: FlaggedSession[];
	totalFlagged: number;
	orphanedPruned: number;
	fallback: boolean;
}> {
	const redis = RedisConfig.getInstance();
	try {
		const sessionIds = await redis.smembers(flaggedSessionsKey());
		const all: FlaggedSession[] = [];
		for (const sid of sessionIds) {
			const h = (await redis.hgetall(flaggedDetailKey(sid))) as Record<string, string>;
			all.push({
				session_id: sid,
				user_id: h.user_id || null,
				s1: h.s1 ? Number(h.s1) : null,
				s2: h.s2 ? Number(h.s2) : null,
				level: normalizeLevel(h.level),
				endpoint: h.endpoint || null,
				ts: h.ts || null,
				features: h.features || null,
			});
		}
		backfillFromDecisions(all);
		// C4: hash chi tiet nckh:flagged:<sid> chi song 24h (TTL dat trong
		// recordFlaggedSession) trong khi set nckh:flagged_sessions khong co TTL,
		// nen phien cu thanh "ma": sid con trong set nhung hash da het han,
		// khong dinh danh duoc user de unflag/ban. [2026-11-06] Khong con co
		// step-up: BLOCK khong chan request nao, phien ma chi la ban ghi mo.
		// Sau backfill tu decisions log ma
		// van khong co user_id thi loai khoi danh sach va don khoi set;
		// so phien ma da don duoc tra ve trong response (orphaned_pruned)
		// thay vi am tham bien mat.
		// Chong race: pipeline cua recordFlaggedSession ghi sadd truoc hset, nen
		// doc lai hash lan hai ngay truoc khi don — sid nao vua duoc ghi
		// hash xong se duoc giu lai thay vi bi don nham.
		const sessions: FlaggedSession[] = [];
		const orphans: FlaggedSession[] = [];
		for (const s of all) {
			if (s.user_id) {
				sessions.push(s);
				continue;
			}
			const h2 = (await redis.hgetall(flaggedDetailKey(s.session_id))) as Record<string, string>;
			if (h2.user_id) {
				s.user_id = h2.user_id;
				if (s.s1 === null && h2.s1) s.s1 = Number(h2.s1);
				if (s.s2 === null && h2.s2) s.s2 = Number(h2.s2);
				if (!s.level) s.level = normalizeLevel(h2.level);
				if (!s.endpoint && h2.endpoint) s.endpoint = h2.endpoint;
				if (!s.ts && h2.ts) s.ts = h2.ts;
				sessions.push(s);
			} else {
				orphans.push(s);
			}
		}
		if (orphans.length > 0) {
			try {
				const pipeline = redis.pipeline();
				pipeline.srem(flaggedSessionsKey(), ...orphans.map((s) => s.session_id));
				for (const s of orphans) pipeline.del(flaggedDetailKey(s.session_id));
				await pipeline.exec();
				console.error(`[nckh] /flagged pruned ${orphans.length} orphan session(s) without identifiable user`);
			} catch (err) {
				console.error("[nckh] /flagged orphan prune failed:", (err as Error)?.message);
			}
		}
		return { sessions, totalFlagged: all.length, orphanedPruned: orphans.length, fallback: false };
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
					features: d.features ?? null,
				});
			} catch {
			}
		}
		return { sessions, totalFlagged: sessions.length, orphanedPruned: 0, fallback: true };
	}
}

router.get(
	"/flagged",
	asyncHandler(async (_req: Request, res: Response) => {
		const [{ sessions, totalFlagged, orphanedPruned, fallback }, thresholds] = await Promise.all([
			listFlagged(),
			getCascadeThresholds(),
		]);
		return res
			.status(200)
			.json(
				ApiResponse.success(
					{
						sessions,
						total_flagged: totalFlagged,
						actionable_count: sessions.length,
						orphaned_pruned: orphanedPruned,
						fallback,
						thresholds,
					},
					"Flagged sessions retrieved",
				),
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
		// C3: user_id phai ton tai that. Truoc day unflag chap nhan bat ky
		// user_id nao (ke ca "0" hoac id bia), van tra 200 "Flag cleared"
		// va ghi audit thanh cong gia.
		try {
			await UserService.getUserById(String(user_id));
		} catch (err: any) {
			const status = err?.statusCode === 404 || /not found/i.test(err?.message || "") ? 404 : 500;
			if (status === 404) {
				return res.status(404).json(ApiResponse.error("User not found", 404));
			}
			console.error("[nckh] admin_unflag user lookup failed:", err?.message || err);
			return res.status(500).json(ApiResponse.error("Failed to clear flag", 500));
		}
		try {
			await clearStepupFlag(String(user_id));
		} catch (err) {
			console.error("[nckh] admin_unflag failed:", (err as Error)?.message);
			return res.status(500).json(ApiResponse.error("Failed to clear flag", 500));
		}
		// C1: chi xoa co Redis la chua du — phien engine phia sidecar van o
		// trang thai terminated nen request duoc cham tiep theo se phat lai
		// quyet dinh BLOCK cu va dung lai co (lan 14 da chung minh). Phai
		// dong phien sidecar giong het duong step-up thanh cong. Hop dong
		// sidecar chi nhan reason "stepup_ok"/"session_terminated" nen
		// unflag gui nhan "stepup_ok"; nguon goc admin_unflag nam o audit
		// phia BE (truong via trong session reset audit + dong admin_action
		// trong decisions log ngay duoi).
		const sessionClosed = await notifySessionClose(String(user_id), "stepup_ok", {
			via: "admin_unflag",
		});
		writeAuditLine({
			action: "admin_unflag",
			user_id,
			session_close: sessionClosed ? "ok" : "failed",
		});
		return res
			.status(200)
			.json(
				ApiResponse.success({ user_id, session_closed: sessionClosed }, "Flag cleared"),
			);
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
