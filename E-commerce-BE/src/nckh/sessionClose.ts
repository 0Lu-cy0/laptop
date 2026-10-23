import fs from "fs";
import path from "path";

// Handoff dong phien engine phia sidecar (dung chung: step-up verify,
// huy phien sau 3 lan sai, admin unflag). Truoc day logic nay chi nam
// trong routes/auth.router.ts; tach ra module dung chung de cac route
// khac (security.routes /unflag) reset phien sidecar cung mot co che,
// tranh truong hop chi xoa co Redis ma phien engine van "terminated"
// nen co tu dung lai o request duoc cham tiep theo (muc C1).
//
// Hop dong sidecar (cascade-service/app.py, chi doc): POST /v1/session/close
// chi nhan reason thuoc {"stepup_ok", "session_terminated"}; reason ngoai
// tap nay -> 400 va KHONG dong phien nao. Vi vay admin unflag buoc phai
// dung nhan "stepup_ok" khi gui sang sidecar; phan biet nguon goc nam o
// audit phia BE (truong "via" trong session reset audit + dong admin_action
// trong decisions log).

export type SessionCloseReason = "stepup_ok" | "session_terminated";

function sessionResetAuditFile(): string {
	return path.resolve(process.cwd(), "logs/nckh_session_reset_audit.jsonl");
}

export function writeSessionResetAudit(
	userId: string,
	reason: SessionCloseReason,
	result: "ok" | "failed",
	error?: string,
	extra?: Record<string, unknown>,
): void {
	try {
		const file = sessionResetAuditFile();
		fs.mkdirSync(path.dirname(file), { recursive: true });
		const line: Record<string, unknown> = {
			ts: new Date().toISOString(),
			user_id: userId,
			reason,
			result,
			...(extra || {}),
		};
		if (result === "failed") {
			line.error = String(error || "unknown_error").replace(/\s+/g, " ").slice(0, 200);
		}
		fs.appendFileSync(file, JSON.stringify(line) + "\n");
	} catch (err) {
		console.error("[nckh] cascade_reset_audit_write_failed:", (err as Error)?.message);
	}
}

// Goi sidecar dong moi phien engine dang mo cua user. Tra true neu sidecar
// xac nhan (200); moi that bai deu ghi audit "failed" va tra false, khong
// nem loi ra ngoai (ben goi tu quyet dinh cach bao cao).
export async function notifySessionClose(
	userId: string,
	reason: SessionCloseReason,
	auditExtra?: Record<string, unknown>,
): Promise<boolean> {
	const secret = process.env.CASCADE_INTERNAL_SECRET;
	const sidecarUrl = (process.env.NCKH_SIDECAR_URL || "http://127.0.0.1:8123").replace(/\/+$/, "");
	if (!secret) {
		console.error(`[nckh] cascade_reset_failed userId=${userId} reason=${reason} error=cascade_internal_secret_not_configured`);
		writeSessionResetAudit(userId, reason, "failed", "cascade_internal_secret_not_configured", auditExtra);
		return false;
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
			writeSessionResetAudit(userId, reason, "ok", undefined, auditExtra);
			return true;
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
	writeSessionResetAudit(userId, reason, "failed", lastError, auditExtra);
	return false;
}
