
export interface SessionFeatures {
	request_count?: number;
	session_duration?: number;
	requests_per_second?: number;
	error_4xx_ratio?: number;
	context_drift_score?: number;
	sensitive_endpoint_ratio?: number;
	endpoint_diversity?: number;
	interval_cv?: number;
}

export interface FlaggedSession {
	session_id: string;
	user_id: string;
	s1: number | null;
	s2: number | null;
	level: "SAFE" | "WARN" | "BLOCK" | "ERROR";
	endpoint: string;
	method?: string;
	ts: string;
	features?: SessionFeatures | string | null;
}

export interface DecisionRow {
	session_id?: string;
	user_id?: string | null;
	s1?: number | null;
	s2?: number | null;
	level?: string;
	decision?: string;
	endpoint?: string;
	ts?: string;
	method?: string;
	reason?: string | null;
	scored?: boolean;
	mode?: string;
	model_version?: string;
	features?: SessionFeatures | string | null;
}

const contractError = (endpoint: string, field: string): Error =>
	new Error(
		`Dữ liệu giám sát lệch định dạng hợp đồng: payload ${endpoint} phải là object có trường '${field}' dạng mảng (contract duy nhất theo SPEC v1.2 Đ6 / ADR-YC4-08).`,
	);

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
