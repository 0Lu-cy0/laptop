import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import RedisConfig from "../config/redisClien";
import ApiResponse from "../dto/res/api.response";
import { isTokenRevoked } from "../utils/tokenRevocation";

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
	const redisClient = RedisConfig.getInstance();
	try {
		const token =
			req.cookies?.accessToken ||
			(req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
				? req.headers.authorization.split(" ")[1]
				: undefined) ||
			(req.query as any)?.token;



		if (!token) {
			return res.status(401).json(new ApiResponse(false, "Unauthorized - No token provided", 401));
		}

		const isBlacklisted = await redisClient.get(`blacklist:${token}`);
		if (isBlacklisted) {
			return res.status(401).json({ message: "Token is blacklisted" });
		}

		const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
		if (await isTokenRevoked(decoded.userId, decoded.tv)) {
			return res.status(401).json({ message: "Token has been revoked" });
		}
		(req as any).user = decoded;

		next();
	} catch (err) {
		console.error("❌ Auth middleware error:", err);
		return res.status(401).json({ message: "Unauthorized" });
	}
};

export const authOptionalMiddleware = async (req: Request, res: Response, next: NextFunction) => {
	const redisClient = RedisConfig.getInstance();
	try {
		const token =
			req.cookies?.accessToken ||
			(req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
				? req.headers.authorization.split(" ")[1]
				: undefined) ||
			(req.query as any)?.token;

		if (!token) {
			(req as any).user = undefined;
			return next();
		}

		const isBlacklisted = await redisClient.get(`blacklist:${token}`);
		if (isBlacklisted) {
			(req as any).user = undefined;
			return next();
		}

		const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
		if (await isTokenRevoked(decoded.userId, decoded.tv)) {
			(req as any).user = undefined;
			return next();
		}
		(req as any).user = decoded;

		next();
	} catch (err) {
		console.error("⚠️ Optional auth middleware error (continuing):", err);
		(req as any).user = undefined;
		next();
	}
};
