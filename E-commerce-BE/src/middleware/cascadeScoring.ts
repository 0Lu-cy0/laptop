// src/middleware/cascadeScoring.ts
// Middleware cham diem cascade (S8, SPEC Tich hop YC4 v4).
// Hook tren su kien res "finish" NGAY SAU requestLogger (mount sau requestLogger
// trong app.ts): dung event qua logRecord.buildLogRecord, POST sang sidecar
// Python /v1/event, ghi moi lan cham vao logs/nckh_decisions.jsonl, gan co Redis
// khi BLOCK. Response cua user da gui truoc — S8 khong bao gio chan response.
//
// D3 (fail-open): sidecar chet/timeout/loi, Redis loi -> chi ghi log, request cua
// user khong bi anh huong. Khong bao gio suy dien quyet dinh khi mo hinh loi.
// Khong rule tay cho detection: quyet dinh den tu sidecar duy nhat.
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { buildLogRecord } from "../nckh/logRecord";
import { setStepupFlag } from "./stepupGate";

const SIDECAR_URL = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
const SIDECAR_TIMEOUT_MS = 2000; // §1.3: sidecar phai tra loi trong 2000ms
const RETRY_DELAY_MS = 100; // S2 duong (4): thu lai 1 lan sau 100ms
const DECISIONS_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_DECISION_FILE || "logs/nckh_decisions.jsonl",
);

// Sidecar chet -> log "cascade_sidecar_down" toi da 1 lan / 60s (chong ngap log, §1.5).
let lastDownLogAt = 0;

try {
	fs.mkdirSync(path.dirname(DECISIONS_FILE), { recursive: true });
} catch {
	/* bo qua */
}

interface SidecarDecision {
	scored: boolean;
	reason?: string;
	session_id?: string;
	s1?: number;
	s2?: number | null;
	level?: "SAFE" | "WARN" | "BLOCK" | "ERROR";
	decision?: "SAFE" | "WARN" | "BLOCK" | "ERROR";
	mode?: "full" | "saving";
	model_version?: string;
	latency_ms?: number;
}

function writeDecisionLine(obj: Record<string, unknown>): void {
	try {
		fs.appendFile(DECISIONS_FILE, JSON.stringify(obj) + "\n", () => {
			/* loi ghi bi nuot */
		});
	} catch {
		/* khong bao gio lam hong request that */
	}
}

function logSidecarDown(reason: string): void {
	const now = Date.now();
	if (now - lastDownLogAt > 60_000) {
		lastDownLogAt = now;
		console.error(`[nckh] cascade_sidecar_down (${reason}) — che do log-only`);
	}
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postEvent(event: Record<string, unknown>): Promise<SidecarDecision> {
	let lastError: unknown = null;
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await fetch(`${SIDECAR_URL}/v1/event`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ event }),
				signal: AbortSignal.timeout(SIDECAR_TIMEOUT_MS),
			});
			if (!res.ok) {
				throw new Error(`sidecar_bad_status:${res.status}`);
			}
			return (await res.json()) as SidecarDecision;
		} catch (err) {
			lastError = err;
			if (attempt === 0) await sleep(RETRY_DELAY_MS);
		}
	}
	throw lastError;
}

async function handleFinished(req: Request, res: Response): Promise<void> {
	const t0 = Date.now();
	try {
		// Dung event tu cung ham thuan voi logger (chong FV-3).
		const event = await buildLogRecord(req, res);

		let sd: SidecarDecision | null = null;
		let transportError: string | null = null;
		try {
			sd = await postEvent(event as unknown as Record<string, unknown>);
		} catch (err) {
			const msg = (err as Error)?.name === "TimeoutError" || (err as Error)?.name === "AbortError"
				? "sidecar_timeout"
				: "sidecar_unreachable";
			transportError = msg;
			logSidecarDown(msg);
		}

		const base = {
			ts: new Date().toISOString(),
			unix: Date.now() / 1000,
			type: "decision",
			user_id: event.user_id,
			role: event.role,
			lsid: event.lsid,
			method: event.method,
			endpoint: event.endpoint,
			path: event.path,
			status: event.status,
		};

		// Duong that bai: sidecar khong tra loi -> quyet dinh ERROR, chi ghi log.
		if (!sd) {
			writeDecisionLine({
				...base,
				scored: false,
				decision: "ERROR",
				reason: transportError || "sidecar_unreachable",
				flag_set: false,
				latency_ms: Date.now() - t0,
			});
			return;
		}

		// Sidecar tra ve nhung khong cham (chua du dieu kien S3).
		if (!sd.scored) {
			writeDecisionLine({
				...base,
				scored: false,
				decision: "SKIPPED",
				reason: sd.reason || "not_scored",
				session_id: sd.session_id ?? null,
				latency_ms: Date.now() - t0,
			});
			return;
		}

		const decision = sd.decision ?? sd.level ?? "ERROR";
		const line: Record<string, unknown> = {
			...base,
			scored: true,
			decision,
			level: sd.level ?? decision,
			s1: sd.s1 ?? null,
			s2: sd.s2 ?? null,
			mode: sd.mode ?? null,
			model_version: sd.model_version ?? null,
			sidecar_latency_ms: sd.latency_ms ?? null,
			session_id: sd.session_id ?? null,
			flag_set: false,
			latency_ms: Date.now() - t0,
		};

		// BLOCK -> gan co step-up (S8). WARN/SAFE/ERROR -> chi ghi log.
		if (decision === "BLOCK") {
			const userId = event.user_id ? String(event.user_id) : null;
			if (!userId) {
				// S8 duong (2): khong the xay ra (S3 yeu cau auth), phong thu.
				line.flag_error = "flag_skipped_no_user";
			} else {
				try {
					await setStepupFlag(userId, String(sd.session_id || ""), {
						user_id: userId,
						session_id: String(sd.session_id || ""),
						s1: String(sd.s1 ?? ""),
						s2: sd.s2 == null ? "" : String(sd.s2),
						level: String(sd.level ?? decision),
						endpoint: String(event.endpoint),
						ts: String(event.ts),
						ip: String(event.ip),
						ua: String(event.ua).slice(0, 200),
						mode: String(sd.mode ?? ""),
						model_version: String(sd.model_version ?? ""),
					});
					line.flag_set = true;
					console.log(`[nckh] BLOCK -> setStepupFlag userId=${userId} session=${sd.session_id}`);
				} catch (err) {
					// S8 duong (3)/(6): Redis loi -> quyet dinh da ghi JSONL, admin doi soat tay.
					const timeout = (err as Error)?.message === "redis_timeout";
					line.flag_error = timeout ? "flag_write_timeout" : "flag_write_failed";
					console.error(
						`[nckh] ${line.flag_error} userId=${userId} session=${sd.session_id} decision=BLOCK — doi soat thu cong`,
					);
				}
			}
		}

		writeDecisionLine(line);
	} catch {
		/* moi loi trong cham diem deu bi nuot — request cua user khong anh huong */
	}
}

export const cascadeScoring = (req: Request, res: Response, next: NextFunction) => {
	// Chay sau response (tren "finish"): overhead tren duong request nong ~0 (FV-2).
	res.on("finish", () => {
		void handleFinished(req, res);
	});
	next();
};

export default cascadeScoring;
