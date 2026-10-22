import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { initLogRequest, buildLogRecord } from "../nckh/logRecord";

const ENABLED = (process.env.NCKH_LOG_ENABLED || "true").toLowerCase() !== "false";
const LOG_FILE = path.resolve(
	process.cwd(),
	process.env.NCKH_LOG_FILE || "logs/nckh_request_logs.jsonl",
);

if (ENABLED) {
	try {
		fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
	} catch {
	}
}

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
	if (!ENABLED) return next();
	if (req.path.startsWith("/api-docs") || req.path === "/favicon.ico") return next();

	try {
		initLogRequest(req, res);

		res.on("finish", async () => {
			try {
				const record = await buildLogRecord(req, res);
				fs.appendFile(LOG_FILE, JSON.stringify(record) + "\n", () => {
				});
			} catch {
			}
		});
	} catch {
	}
	return next();
};

export default requestLogger;
