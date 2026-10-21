import { Request, Response, NextFunction } from "express";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { UserRole } from "../common/UserRole";

export interface AuthRequest extends Request {
	user?: {
		id: number;
		email: string;
		role: UserRole;
	};
}

export const adminMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
	try {
		// Kiểm tra user đã được authenticate chưa
		if (!req.user) {
			throw new ApiException(ErrorCode.UNAUTHORIZED, "Authentication required");
		}

		// Kiểm tra user có role ADMIN không
		if (req.user.role !== UserRole.ADMIN) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Admin access required");
		}

		next();
	} catch (error) {
		next(error);
	}
};
