// src/middleware/requestLogger.ts
// Middleware ghi log hanh vi request phuc vu de tai NCKH (Cascade IF + LSTM).
// Ghi 1 dong JSON/request vao file JSONL, cung schema voi module log cua web C#
// (RequestLoggerModule.cs) de tang chuyen doi du lieu dung chung.
// Nguyen tac: ghi TAT CA request API; khong ghi query string va body;
// moi loi trong middleware deu bi nuot - khong bao gio lam hong request that.
//
// YC4: phan dung ban ghi da tach sang src/nckh/logRecord.ts (buildLogRecord).
// Hanh vi byte-identical voi ban cu — dung chung cho logger va cascade (FV-3).
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { initLogRequest, buildLogRecord } from "../nckh/logRecord";

const ENABLED = (process.env.NCKH_LOG_ENABLED || "true").toLowerCase() !== "false";
const LOG_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_LOG_FILE || "logs/nckh_request_logs.jsonl",
);

// Tao san thu muc log khi module duoc nap; loi o day khong duoc lam sap app.
if (ENABLED) {
	try {
		fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
	} catch {
		/* bo qua */
	}
}

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
	if (!ENABLED) return next();
	// Bo qua tai lieu Swagger va favicon - khong phai hanh vi nguoi dung.
	if (req.path.startsWith("/api-docs") || req.path === "/favicon.ico") return next();

	try {
		// Chup context ngay khi request vua den (bug a: fullPath; bug c: blacklist
		// promise; gan cookie nckh_lsid) — chi tiet trong src/nckh/logRecord.ts.
		initLogRequest(req, res);

		res.on("finish", async () => {
			try {
				const record = await buildLogRecord(req, res);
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
