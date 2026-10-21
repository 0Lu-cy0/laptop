// src/middleware/requestLogger.ts
// Middleware ghi log hanh vi request phuc vu de tai NCKH (Cascade IF + LSTM).
// Ghi 1 dong JSON/request vao file JSONL, cung schema voi module log cua web C#
// (RequestLoggerModule.cs) de tang chuyen doi du lieu dung chung.
// Nguyen tac: ghi TAT CA request API; khong ghi query string va body;
// moi loi trong middleware deu bi nuot - khong bao gio lam hong request that.
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import RedisConfig from "../config/redisClien";

const ENABLED = (process.env.NCKH_LOG_ENABLED || "true").toLowerCase() !== "false";
const LOG_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_LOG_FILE || "logs/nckh_request_logs.jsonl",
);
const LSID_COOKIE = "nckh_lsid";
const LSID_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngay, khop thiet ke truoc

// Tao san thu muc log khi module duoc nap; loi o day khong duoc lam sap app.
if (ENABLED) {
	try {
		fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
	} catch {
		/* bo qua */
	}
}

// Cung quy tac phan loai thiet bi voi bo sinh du lieu Cascade (ban C#).
function deviceOf(ua: string): string {
	const u = ua || "";
	if (/python-requests|curl|Scrapy|Go-http-client/i.test(u)) return "automated";
	if (/Mobile|Android|iPhone/i.test(u)) return "mobile";
	return "desktop";
}

// Che cac doan dinh danh trong path khi khong co route template (vd 404),
// de tu vung endpoint khong no tung vi UUID/id that.
function maskPath(p: string): string {
	return p
		.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
		.replace(/\/\d+(?=\/|$)/g, "/:id");
}

// Chuan hoa endpoint: bo "/" o cuoi (bug b: GET /api/products ghi "/api/products/"
// vi route.path cua route danh sach la "/"), tru khi endpoint chi la "/".
function normalizeEndpoint(ep: string): string {
	if (ep.length > 1) {
		ep = ep.replace(/\/+$/, "");
	}
	return ep || "/";
}

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
	if (!ENABLED) return next();
	// Bo qua tai lieu Swagger va favicon - khong phai hanh vi nguoi dung.
	if (req.path.startsWith("/api-docs") || req.path === "/favicon.ico") return next();

	try {
		const start = Date.now();

		// --- Bug (a): chup duong dan day du ngay khi request vua den ---
		// req.path / req.baseUrl / req.route tai thoi diem res "finish" da bi cac
		// router cat bot: request bi auth middleware chan 401 o /api/users/myprofile
		// chi con req.path = "/myprofile" va khong co route -> mat tien to /api/users.
		// req.originalUrl khong bao gio bi Express sua -> dung no lam nguon suy endpoint.
		const fullPath = (req.originalUrl || req.path || "").split("?")[0];

		// --- Bug (c): chup trang thai blacklist cua accessToken ngay khi request den ---
		// Nhanh fallback (duoi day) chi verify chu ky JWT nen token da logout van
		// hop le ve chu ky -> ghi nham auth=true du server tra 401. Auth middleware
		// that kiem tra key "blacklist:<token>" trong Redis; logger cung phai kiem.
		// Truy van Redis la bat dong bo nen chay ngay tu dau va await lai o "finish":
		// nhu vay request logout (token bi blacklist TRONG luc xu ly request nay)
		// van ghi auth=true dung thuc te, con request den SAU logout ghi auth=false.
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

		// --- Cookie noi phien nckh_lsid: gan hanh vi an danh <-> dang nhap ---
		let lsid = (req.cookies && req.cookies[LSID_COOKIE]) as string | undefined;
		if (!lsid) {
			lsid = crypto.randomUUID();
			res.cookie(LSID_COOKIE, lsid, {
				httpOnly: true,
				maxAge: LSID_MAX_AGE_MS,
				sameSite: "lax",
			});
		}

		res.on("finish", async () => {
			try {
				// --- Danh tinh: uu tien req.user do auth middleware gan;
				// neu chua co (route cong khai) thi doc cookie accessToken nhu ban C# ---
				let userId: string | null = null;
				let role: string | null = null;
				const u = (req as any).user;
				if (u && (u.userId || u.role)) {
					userId = u.userId ?? null;
					role = u.role ?? null;
				} else if (accessToken && process.env.JWT_SECRET) {
					try {
						const decoded: any = jwt.verify(accessToken, process.env.JWT_SECRET);
						if (decoded && decoded.userId) {
							// Bug (c): chu ky hop le nhung token da vao blacklist (sau logout)
							// thi coi nhu an danh. Timeout 1s de log khong bao gio treo vi Redis.
							let blacklisted = false;
							if (blacklistPromise) {
								blacklisted = await Promise.race([
									blacklistPromise,
									new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1000)),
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
				let endpoint: string;
				if ((req as any).route && (req as any).route.path && (req.baseUrl || "")) {
					endpoint = (req.baseUrl || "") + String((req as any).route.path);
				} else {
					// Bug (a): khong co route (401 bi chan som o router.use cua auth
					// middleware) hoac baseUrl rong -> suy endpoint tu full path da
					// mask UUID/so id: "/api/users/myprofile", "/api/users/:id", ...
					endpoint = maskPath(fullPath);
				}
				endpoint = normalizeEndpoint(endpoint); // Bug (b): bo "/" cuoi thua

				const ipRaw =
					(req.headers["x-forwarded-for"] as string) || req.ip || req.socket.remoteAddress || "";
				const ua = (req.headers["user-agent"] as string) || "";

				const record = {
					ts: new Date().toISOString(),
					unix: Date.now() / 1000,
					lsid,
					auth: userId !== null,
					user_id: userId,
					role,
					method: req.method,
					path: fullPath,
					endpoint,
					status: res.statusCode,
					duration_ms: Date.now() - start,
					ip: String(ipRaw).split(",")[0].trim(),
					ua,
					device: deviceOf(ua),
				};

				fs.appendFile(LOG_FILE, JSON.stringify(record) + "\n", () => {
					/* moi loi ghi deu bi nuot */
				});
			} catch {
				/* khong bao gio lam hong request that */
			}
		});
	} catch {
		/* bo qua moi loi o tang gan cookie */
	}
	return next();
};

export default requestLogger;
