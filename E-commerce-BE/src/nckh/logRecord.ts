// src/nckh/logRecord.ts
// Ham thuan dung ban ghi log hanh vi request phuc vu de tai NCKH (YC4).
// TACH NGUYEN VAN tu src/middleware/requestLogger.ts (ke ca 3 bug a/b/c da sua):
//  - requestLogger dung lai ham nay -> hanh vi ghi log byte-identical.
//  - cascadeScoring dung lai ham nay de dung event gui sang sidecar -> chong lech
//    schema giua log luc train va event luc chay that (FV-3, SPEC Tich hop YC4 v4).
//
// Cau truc 2 buoc (bat buoc giu nguyen de bao toan bug-fix c):
//  1) initLogRequest(req, res): chay NGAY khi request vua den (dau middleware) de
//     chup fullPath (bug a), bat dau truy van blacklist Redis (bug c), gan cookie
//     nckh_lsid. Luu context vao req de buoc 2 doc lai.
//  2) buildLogRecord(req, res): chay tren su kien res "finish" (bat dong bo), ghep
//     context + trang thai cuoi (req.user, res.statusCode) thanh ban ghi 15 truong.
import { Request, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import RedisConfig from "../config/redisClien";

/** Ban ghi log 15 truong — dung schema voi SPEC sinh du lieu v4 (schema contract §5.3). */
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
const LSID_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngay, khop thiet ke truoc
const REDIS_BLACKLIST_TIMEOUT_MS = 1000; // timeout cho await blacklist o "finish"

const LOG_CTX_PROP = "__nckhLogCtx";

interface RequestLogContext {
	start: number;
	fullPath: string;
	lsid: string;
	accessToken?: string;
	blacklistPromise: Promise<boolean> | null;
}

// Cung quy tac phan loai thiet bi voi bo sinh du lieu Cascade (ban C#).
export function deviceOf(ua: string): string {
	const u = ua || "";
	if (/python-requests|curl|Scrapy|Go-http-client/i.test(u)) return "automated";
	if (/Mobile|Android|iPhone/i.test(u)) return "mobile";
	return "desktop";
}

// Che cac doan dinh danh trong path khi khong co route template (vd 404),
// de tu vung endpoint khong no tung vi UUID/id that.
// F-W5B-RAWID (SPEC v1.2 muc D5): ngoai UUID hop le va id so thuan, che ca
// cac dang id tho da quan sat o vong 1:
//  - UUID meo: cac nhom hex noi bang "-" nhung sai do dai (vd nhom cuoi 11
//    ky tu thay vi 12: "b4af7b3a-a23c-408a-8414-36f333d3ffb");
//  - id chu-so lien (vd "abc123", ma don "ORD20251109001", chuoi hex dai):
//    doan co ca chu lan so, dai >= 6, khong chua dau tach.
// KHONG che doan literal cua route (chi gom chu, vd "cancel", "read",
// "status", "myprofile", "shipping-address") vi cac quy tac tren deu doi
// hoi co chu so / cau truc hex.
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

// --- Bang template route da biet (F-B4-1, ADR-YC4-07 / SPEC v1.2 muc D5) ---
// Nguon: endpoint_map.json cua cascade-service (DUNG CHUNG ban map ma
// sidecar token hoa) — file nay chi DOC map, tuyet doi khong sua map.
// Nap luoi mot lan, loi doc -> bang rong (fallback maskPath nhu cu) + log loi.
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

/**
 * Anh xa (method, fullPath) -> template route da biet. Mot doan template
 * ":param" khop bat ky mot doan path khac rong; doan literal phai bang nhau.
 * Khi biet routePath (req.route.path con song o "finish"): chi chap nhan
 * template co hau to bang routePath — routePath khong nam trong bang thi
 * tra null (khong doan bua), caller roi xuong fallback.
 * Uu tien khi nhieu ung vien: nhieu doan literal hon (template cu the hon,
 * vd "/api/users/myprofile" thang "/api/users/:id"), roi tham so xuat hien
 * som hon, roi thu tu chuoi (deterministic).
 */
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

// Path "gan trung" mot route co tham so: cac doan literal truoc tham so dau
// tien cua mot template nao do khop prefix cua path — dau hieu resolve loi
// can quan sat duoc (SPEC v1.2 D5, nhanh (6)), thay vi im lang mask cung.
function looksLikeParamRoutePath(fullPath: string): boolean {
	const pSegs = fullPath.split("/");
	return loadKnownTemplates().some((t) => {
		if (t.firstParamIdx <= 0) return false;
		const prefix = t.segments.slice(0, t.firstParamIdx);
		return prefix.every((s, i) => s === pSegs[i]) && pSegs.length >= prefix.length;
	});
}

// Chuan hoa endpoint: bo "/" o cuoi (bug b: GET /api/products ghi "/api/products/"
// vi route.path cua route danh sach la "/"), tru khi endpoint chi la "/".
export function normalizeEndpoint(ep: string): string {
	if (ep.length > 1) {
		ep = ep.replace(/\/+$/, "");
	}
	return ep || "/";
}

function getCtx(req: Request): RequestLogContext | undefined {
	return (req as any)[LOG_CTX_PROP] as RequestLogContext | undefined;
}

/**
 * Chup du lieu thoi diem request vua den. PHAI goi o dau middleware (truoc next()).
 * @param setCookie true khi goi o dau request (gan cookie nckh_lsid binh thuong);
 *   false khi goi muon (vd fallback o "finish") — khong duoc set header sau response.
 */
export function initLogRequest(req: Request, res: Response, setCookie = true): RequestLogContext {
	const start = Date.now();

	// --- Bug (a): chup duong dan day du ngay khi request vua den ---
	const fullPath = (req.originalUrl || req.path || "").split("?")[0];

	// --- Bug (c): chup trang thai blacklist cua accessToken ngay khi request den ---
	const accessToken = req.cookies && (req.cookies.accessToken as string | undefined);
	let blacklistPromise: Promise<boolean> | null = null;
	if (accessToken) {
		blacklistPromise = (async () => {
			try {
				const v = await RedisConfig.getInstance().get(`blacklist:${accessToken}`);
				return !!v;
			} catch {
				return false; // Redis loi -> giu hanh vi cu (chi dua vao chu ky JWT)
			}
		})();
	}

	// --- Cookie noi phien nckh_lsid ---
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

/**
 * Dung ban ghi log 15 truong tu (req, res) tren su kien res "finish".
 * Neu initLogRequest chua duoc goi (vd cascade chay khi logger tat), tu khoi tao
 * context o che do khong set cookie.
 */
export async function buildLogRecord(req: Request, res: Response): Promise<LogRecord> {
	let ctx = getCtx(req);
	if (!ctx) ctx = initLogRequest(req, res, false);

	// --- Danh tinh: uu tien req.user do auth middleware gan;
	// neu chua co (route cong khai) thi doc cookie accessToken nhu ban C# ---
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
				// Bug (c): chu ky hop le nhung token da vao blacklist (sau logout)
				// thi coi nhu an danh. Timeout 1s de log khong bao gio treo vi Redis.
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
			/* token het han/bi thu hoi -> coi nhu an danh */
		}
	}

	// --- Endpoint template (khong chua id that) ---
	// F-B4-1 (ADR-YC4-07 / SPEC v1.2 muc D5) — thu tu resolve:
	//  (i) Template Express (baseUrl + route.path) khi ca hai con tai "finish"
	//      (response ket thuc ngay trong route: thanh cong, hoac controller tu
	//      catch loi roi tra response tai cho nhu payment).
	//  (ii) Neu khong: anh xa (method, fullPath) theo bang template da biet
	//      (resolveKnownTemplate, doc tu endpoint_map.json). Duong nay bat
	//      duoc ca hai ca con lai da chung minh bang probe:
	//       - controller nem loi -> asyncHandler next(err) -> loi thoat khoi
	//         cac sub-router toi GlobalExceptionHandler cap app; router cua
	//         Express khoi phuc req.baseUrl ve "" khi thoat nen nhanh (i)
	//         truot, NHUNG req.route.path van con song -> dung lam hau to
	//         de chon dung template (":orderId", ":notificationId", ...);
	//       - request bi chan som o router.use (401) — chua kip match route.
	//      Cam giu mask cung ":id" cho route co template dat ten khac.
	//  (iii) Khong khop template nao (endpoint la that): fallback maskPath —
	//      giu nguyen hanh vi ep=125, khong kich hoat cham.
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
			// Nhanh (6) cua D5: loi resolve khong duoc im lang — neu request
			// tung match route (routePath con) hoac path giong route co tham
			// so ma van khong resolve duoc, ghi log de quan sat.
			if (routePath || looksLikeParamRoutePath(ctx.fullPath)) {
				console.error(
					`[nckh] endpoint_resolve_fallback method=${req.method} path=${ctx.fullPath} route=${routePath || "-"} masked=${endpoint}`,
				);
			}
		}
	}
	endpoint = normalizeEndpoint(endpoint); // Bug (b): bo "/" cuoi thua

	const ipRaw =
		(req.headers["x-forwarded-for"] as string) || req.ip || req.socket.remoteAddress || "";
	const ua = (req.headers["user-agent"] as string) || "";

	// THU TU TRUONG BAT BUOC NGUYEN VAN (byte-identical voi requestLogger cu).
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
