import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { buildLogRecord } from "../nckh/logRecord";
import { recordFlaggedSession } from "./stepupGate";

const SIDECAR_URL = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
const SIDECAR_TIMEOUT_MS = 2000;
const RETRY_DELAY_MS = 100;
const DECISIONS_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_DECISION_FILE || "logs/nckh_decisions.jsonl",
);

let lastDownLogAt = 0;

try {
	fs.mkdirSync(path.dirname(DECISIONS_FILE), { recursive: true });
} catch {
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
	features?: Record<string, number> | null;
}

function writeDecisionLine(obj: Record<string, unknown>): void {
	try {
		fs.appendFile(DECISIONS_FILE, JSON.stringify(obj) + "\n", () => {
		});
	} catch {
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
			features: sd.features ?? null,
			flag_set: false,
			latency_ms: Date.now() - t0,
		};

		if (decision === "BLOCK") {
			const userId = event.user_id ? String(event.user_id) : null;
			if (!userId) {
				line.flag_error = "flag_skipped_no_user";
			} else {
				try {
					await recordFlaggedSession(userId, String(sd.session_id || ""), {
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
						features: sd.features ? JSON.stringify(sd.features) : "", 
					});
					line.flag_set = true;
				} catch (err) {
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
	}
}

export const cascadeScoring = (req: Request, res: Response, next: NextFunction) => {
	// [listA-race] Dong bo hoa scoring truoc khi response flush.
	// Truoc day: res.on("finish") -> void handleFinished() — scoring va ghi
	// log chi chay SAU KHI response da tra ve client, nen request ke tiep
	// (dau do buy-now/change-password) co the chay truoc khi decision duoc
	// ghi (tai hien: dau do 201 trong cua so [BLOCK_ts - latency, BLOCK_ts)
	// cua decisions log).
	// Nay: boc res.end — handler van chay binh thuong, nhung flush that
	// (originalEnd, giu nguyen compression) chi xay ra SAU KHI handleFinished
	// xong, tuc la sau khi decision da ghi xong vao decisions log.
	// [2026-11-06] Ly do goc (dam bao gate request ke tiep thay co step-up
	// neu phien vua bi BLOCK) khong con: BLOCK khong dat co step-up nua
	// (cascade chi danh gia, xem stepupGate.ts). Giu boc de decision log
	// luon duoc ghi truoc khi response tra ve.
	let scored = false;
	const runOnce = async (): Promise<void> => {
		if (scored) return;
		scored = true;
		await handleFinished(req, res);
	};
	const originalEnd = (res as unknown as { end: (...args: unknown[]) => unknown }).end.bind(res);
	(res as unknown as { end: (...args: unknown[]) => unknown }).end = (...args: unknown[]) => {
		void runOnce().then(
			() => originalEnd(...args),
			() => originalEnd(...args),
		);
		return res;
	};
	// Du phong: neu response ket thuc ma khong qua end bi boc, finish van
	// kich scoring 1 lan duy nhat nho co scored (finish sau end that cung
	// la no-op vi scored da true).
	res.on("finish", () => {
		void runOnce();
	});
	next();
};

export default cascadeScoring;
