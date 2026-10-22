import { Request, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import RedisConfig from "../config/redisClien";

export interface LogRecord {
	ts: string;
	unix: number;
	lsid: string;
	auth: boolean;
	user_id: string | null;
	role: string | null;
	method: string;
	path: string;
	endpoint: string;
	status: number;
	duration_ms: number;
	ip: string;
	ua: string;
	device: string;
}

export const LSID_COOKIE = "nckh_lsid";
const LSID_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const REDIS_BLACKLIST_TIMEOUT_MS = 1000;

const LOG_CTX_PROP = "__nckhLogCtx";

interface RequestLogContext {
	start: number;
	fullPath: string;
	lsid: string;
	accessToken?: string;
	blacklistPromise: Promise<boolean> | null;
}

export function deviceOf(ua: string): string {
	const u = ua || "";
	if (/python-requests|curl|Scrapy|Go-http-client/i.test(u)) return "automated";
	if (/Mobile|Android|iPhone/i.test(u)) return "mobile";
	return "desktop";
}

const UUID_SEGMENT_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MALFORMED_UUID_SEGMENT_RE = /^[0-9a-f]{2,}(?:-[0-9a-f]{2,}){2,}$/i;
const ALNUM_ID_SEGMENT_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]{6,}$/;

export function maskPath(p: string): string {
	return p
		.split("/")
		.map((seg) => {
			if (!seg) return seg;
			if (UUID_SEGMENT_RE.test(seg)) return ":id";
			if (/^\d+$/.test(seg)) return ":id";
			if (MALFORMED_UUID_SEGMENT_RE.test(seg) && /\d/.test(seg)) return ":id";
			if (ALNUM_ID_SEGMENT_RE.test(seg)) return ":id";
			return seg;
		})
		.join("/");
}

interface KnownTemplate {
	method: string;
	template: string;
	segments: string[];
	literalCount: number;
	firstParamIdx: number;
}

let knownTemplatesCache: KnownTemplate[] | null = null;

function loadKnownTemplates(): KnownTemplate[] {
	if (knownTemplatesCache) return knownTemplatesCache;
	knownTemplatesCache = [];
	try {
		const mapPath = path.resolve(__dirname, "../../cascade-service/models/endpoint_map.json");
		const raw = JSON.parse(fs.readFileSync(mapPath, "utf8"));
		const pairs: string[] = raw && raw.endpoint_map ? Object.keys(raw.endpoint_map) : [];
		for (const key of pairs) {
			const sp = key.indexOf(" ");
			if (sp <= 0) continue;
			const template = key.slice(sp + 1);
			const segments = template.split("/");
			knownTemplatesCache.push({
				method: key.slice(0, sp),
				template,
				segments,
				literalCount: segments.filter((s) => s && !s.startsWith(":")).length,
				firstParamIdx: segments.findIndex((s) => s.startsWith(":")),
			});
		}
	} catch (err) {
		console.error(`[nckh] endpoint_map_load_failed: ${(err as Error)?.message || err}`);
	}
	return knownTemplatesCache;
}

export function resolveKnownTemplate(
	method: string,
	fullPath: string,
	routePath?: string | null,
): string | null {
	const pSegs = fullPath.split("/");
	let cands = loadKnownTemplates().filter(
		(t) =>
			t.method === method &&
			t.segments.length === pSegs.length &&
			t.segments.every((s, i) => (s.startsWith(":") ? pSegs[i].length > 0 : s === pSegs[i])),
	);
	if (routePath && routePath !== "/") {
		cands = cands.filter((t) => t.template.endsWith(routePath));
		if (!cands.length) return null;
	}
	if (!cands.length) return null;
	cands.sort(
		(a, b) =>
			b.literalCount - a.literalCount ||
			(a.firstParamIdx === -1 ? 999 : a.firstParamIdx) -
				(b.firstParamIdx === -1 ? 999 : b.firstParamIdx) ||
			(a.template < b.template ? -1 : 1),
	);
	return cands[0].template;
}

function looksLikeParamRoutePath(fullPath: string): boolean {
	const pSegs = fullPath.split("/");
	return loadKnownTemplates().some((t) => {
		if (t.firstParamIdx <= 0) return false;
		const prefix = t.segments.slice(0, t.firstParamIdx);
		return prefix.every((s, i) => s === pSegs[i]) && pSegs.length >= prefix.length;
	});
}

export function normalizeEndpoint(ep: string): string {
	if (ep.length > 1) {
		ep = ep.replace(/\/+$/, "");
	}
	return ep || "/";
}

function getCtx(req: Request): RequestLogContext | undefined {
	return (req as any)[LOG_CTX_PROP] as RequestLogContext | undefined;
}

export function initLogRequest(req: Request, res: Response, setCookie = true): RequestLogContext {
	const start = Date.now();

	const fullPath = (req.originalUrl || req.path || "").split("?")[0];

	const accessToken = req.cookies && (req.cookies.accessToken as string | undefined);
	let blacklistPromise: Promise<boolean> | null = null;
	if (accessToken) {
		blacklistPromise = (async () => {
			try {
				const v = await RedisConfig.getInstance().get(`blacklist:${accessToken}`);
				return !!v;
			} catch {
				return false;
			}
		})();
	}

	let lsid = (req.cookies && req.cookies[LSID_COOKIE]) as string | undefined;
	if (!lsid) {
		lsid = crypto.randomUUID();
		if (setCookie) {
			res.cookie(LSID_COOKIE, lsid, {
				httpOnly: true,
				maxAge: LSID_MAX_AGE_MS,
				sameSite: "lax",
			});
		}
	}

	const ctx: RequestLogContext = { start, fullPath, lsid, accessToken, blacklistPromise };
	(req as any)[LOG_CTX_PROP] = ctx;
	return ctx;
}

export async function buildLogRecord(req: Request, res: Response): Promise<LogRecord> {
	let ctx = getCtx(req);
	if (!ctx) ctx = initLogRequest(req, res, false);

	let userId: string | null = null;
	let role: string | null = null;
	const u = (req as any).user;
	if (u && (u.userId || u.role)) {
		userId = u.userId ?? null;
		role = u.role ?? null;
	} else if (ctx.accessToken && process.env.JWT_SECRET) {
		try {
			const decoded: any = jwt.verify(ctx.accessToken, process.env.JWT_SECRET);
			if (decoded && decoded.userId) {
				let blacklisted = false;
				if (ctx.blacklistPromise) {
					blacklisted = await Promise.race([
						ctx.blacklistPromise,
						new Promise<boolean>((resolve) => setTimeout(() => resolve(false), REDIS_BLACKLIST_TIMEOUT_MS)),
					]);
				}
				if (!blacklisted) {
					userId = decoded.userId;
					role = decoded.role ?? null;
				}
			}
		} catch {
		}
	}

	let endpoint: string;
	const routePath =
		(req as any).route && (req as any).route.path ? String((req as any).route.path) : null;
	if (routePath && (req.baseUrl || "")) {
		endpoint = (req.baseUrl || "") + routePath;
	} else {
		const resolved = resolveKnownTemplate(req.method, ctx.fullPath, routePath);
		if (resolved) {
			endpoint = resolved;
		} else {
			endpoint = maskPath(ctx.fullPath);
			if (routePath || looksLikeParamRoutePath(ctx.fullPath)) {
				console.error(
					`[nckh] endpoint_resolve_fallback method=${req.method} path=${ctx.fullPath} route=${routePath || "-"} masked=${endpoint}`,
				);
			}
		}
	}
	endpoint = normalizeEndpoint(endpoint);

	const ipRaw =
		(req.headers["x-forwarded-for"] as string) || req.ip || req.socket.remoteAddress || "";
	const ua = (req.headers["user-agent"] as string) || "";

	const record: LogRecord = {
		ts: new Date().toISOString(),
		unix: Date.now() / 1000,
		lsid: ctx.lsid,
		auth: userId !== null,
		user_id: userId,
		role,
		method: req.method,
		path: ctx.fullPath,
		endpoint,
		status: res.statusCode,
		duration_ms: Date.now() - ctx.start,
		ip: String(ipRaw).split(",")[0].trim(),
		ua,
		device: deviceOf(ua),
	};

	return record;
}

export default buildLogRecord;
