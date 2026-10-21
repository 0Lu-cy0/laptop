// src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import RedisConfig from "../config/redisClien";
import ApiResponse from "../dto/res/api.response";

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
	const redisClient = RedisConfig.getInstance();
	try {
		// Đọc token từ cookie hoặc header Bearer (fallback)
		const token =
			req.cookies?.accessToken ||
			(req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
				? req.headers.authorization.split(" ")[1]
				: undefined) ||
			(req.query as any)?.token;

		console.log("🔐 Token from cookie/header:", token ? "exists" : "missing"); // Debug

		if (!token) {
			return res.status(401).json(new ApiResponse(false, "Unauthorized - No token provided", 401));
		}

		// check trong redis (blacklist)
		const isBlacklisted = await redisClient.get(`blacklist:${token}`);
		if (isBlacklisted) {
			return res.status(401).json({ message: "Token is blacklisted" });
		}

		// verify token
		const decoded = jwt.verify(token, process.env.JWT_SECRET!);
		(req as any).user = decoded; // gán vào req để controller dùng

		next();
	} catch (err) {
		console.error("❌ Auth middleware error:", err); // Debug
		return res.status(401).json({ message: "Unauthorized" });
	}
};

// Optional auth middleware - không bắt buộc phải có token
// Nếu có token hợp lệ thì gán vào req.user, nếu không thì để undefined
export const authOptionalMiddleware = async (req: Request, res: Response, next: NextFunction) => {
	const redisClient = RedisConfig.getInstance();
	try {
		// Đọc token từ cookie hoặc header Bearer (fallback)
		const token =
			req.cookies?.accessToken ||
			(req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
				? req.headers.authorization.split(" ")[1]
				: undefined) ||
			(req.query as any)?.token;

		// Nếu không có token, cho phép request đi qua với user = undefined
		if (!token) {
			(req as any).user = undefined;
			return next();
		}

		// check trong redis (blacklist)
		const isBlacklisted = await redisClient.get(`blacklist:${token}`);
		if (isBlacklisted) {
			(req as any).user = undefined;
			return next();
		}

		// verify token
		const decoded = jwt.verify(token, process.env.JWT_SECRET!);
		(req as any).user = decoded; // gán vào req để controller dùng

		next();
	} catch (err) {
		// Nếu token không hợp lệ, vẫn cho phép request đi qua
		console.error("⚠️ Optional auth middleware error (continuing):", err);
		(req as any).user = undefined;
		next();
	}
};
