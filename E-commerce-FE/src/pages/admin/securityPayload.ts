/**
 * securityPayload — logic parse THUẦN cho contract payload trang giám sát
 * admin (SPEC tích hợp YC4 v1.2 §1.3 S10/Đ6 + §1.4, ADR-YC4-08).
 *
 * Vì sao tách file util cạnh trang (không export từ file trang): file trang
 * kéo theo React/MUI/AdminLayout nên không thể nạp độc lập để test; helper
 * thuần ở đây không import gì, vừa được AdminSecurityPage dùng, vừa được
 * harness node (TC-22) biên dịch/nạp riêng với fixture response thật.
 *
 * Contract DUY NHẤT (BE là chuẩn, ADR-YC4-08):
 *   GET /api/admin/security/flagged   -> data: { sessions, fallback }
 *   GET /api/admin/security/decisions -> data: { decisions }
 * Không tồn tại nhánh Array / `items` nào — payload lệch dạng (không phải
 * object, hoặc thiếu trường chuẩn dạng mảng) phải NÉM lỗi để trang lộ thành
 * trạng thái lỗi tải dữ liệu nhìn thấy được, KHÔNG nuốt thành [] im lặng.
 * `sessions: []` / `decisions: []` là payload hợp lệ (trạng thái trống thật).
 */

export interface FlaggedSession {
	session_id: string;
	user_id: string;
	s1: number | null;
	s2: number | null;
	level: "SAFE" | "WARN" | "BLOCK" | "ERROR";
	endpoint: string;
	ts: string;
}

export interface DecisionRow {
	session_id?: string;
	s1?: number | null;
	s2?: number | null;
	level?: string;
	decision?: string;
	endpoint?: string;
	ts?: string;
	mode?: string;
	model_version?: string;
}

const contractError = (endpoint: string, field: string): Error =>
	new Error(
		`Dữ liệu giám sát lệch định dạng hợp đồng: payload ${endpoint} phải là object có trường '${field}' dạng mảng (contract duy nhất theo SPEC v1.2 Đ6 / ADR-YC4-08).`,
	);

/** Parse payload của GET /flagged (đã bóc envelope: res.data.data). */
export function parseFlaggedPayload(payload: unknown): { sessions: FlaggedSession[]; fallback: boolean } {
	if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
		throw contractError("/flagged", "sessions");
	}
	const p = payload as Record<string, unknown>;
	if (!Array.isArray(p.sessions)) {
		throw contractError("/flagged", "sessions");
	}
	if (p.fallback !== undefined && typeof p.fallback !== "boolean") {
		throw new Error(
			"Dữ liệu giám sát lệch định dạng hợp đồng: trường 'fallback' của payload /flagged phải là boolean.",
		);
	}
	return { sessions: p.sessions as FlaggedSession[], fallback: Boolean(p.fallback) };
}

/** Parse payload của GET /decisions (đã bóc envelope: res.data.data). */
export function parseDecisionsPayload(payload: unknown): DecisionRow[] {
	if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
		throw contractError("/decisions", "decisions");
	}
	const p = payload as Record<string, unknown>;
	if (!Array.isArray(p.decisions)) {
		throw contractError("/decisions", "decisions");
	}
	return p.decisions as DecisionRow[];
}
