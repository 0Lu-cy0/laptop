// src/middleware/userStatus.middleware.ts
import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { User } from "../entities/User";
import { UserStatus } from "../common/UserStatus";
import ApiResponse from "../dto/res/api.response";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

/**
 * Middleware kiểm tra trạng thái user có ACTIVE không
 * Chỉ cho phép user ACTIVE thực hiện các hành động quan trọng
 */
export const checkUserActiveStatus = async (req: Request, res: Response, next: NextFunction) => {
	try {
		const userToken = (req as any).user;
		if (!userToken) {
			return res.status(401).json(ApiResponse.error("Authentication required"));
		}

		const userId = userToken.userId || userToken.id;
		const userRepo = AppDataSource.getRepository(User);

		const user = await userRepo.findOne({
			where: { id: userId },
			select: ["id", "accountStatus", "email", "userName"],
		});

		if (!user) {
			return res.status(404).json(ApiResponse.error("User not found"));
		}

		// Kiểm tra trạng thái user
		switch (user.accountStatus) {
			case UserStatus.BLOCKED:
				console.log(`🚫 Blocked user attempted action: ${user.email}`);
				return res
					.status(403)
					.json(
						ApiResponse.error(
							"Your account has been blocked. Please contact support.",
							403,
							"ACCOUNT_BLOCKED",
						),
					);

			case UserStatus.INACTIVE:
				console.log(`⏸️ Inactive user attempted action: ${user.email}`);
				return res
					.status(403)
					.json(
						ApiResponse.error(
							"Your account is inactive. Please contact support.",
							403,
							"ACCOUNT_INACTIVE",
						),
					);

			case UserStatus.PENDING:
				console.log(`⏳ Pending user attempted action: ${user.email}`);
				return res
					.status(403)
					.json(
						ApiResponse.error(
							"Your account is pending verification. Please verify your email.",
							403,
							"ACCOUNT_PENDING",
						),
					);

			case UserStatus.ACTIVE:
				// User is active - continue
				console.log(`✅ Active user action: ${user.email}`);
				break;

			default:
				console.log(`❓ Unknown status user attempted action: ${user.email} - ${user.accountStatus}`);
				return res
					.status(403)
					.json(
						ApiResponse.error(
							"Invalid account status. Please contact support.",
							403,
							"INVALID_ACCOUNT_STATUS",
						),
					);
		}

		// Attach user info to request for later use
		(req as any).activeUser = user;
		next();
	} catch (error) {
		console.error("❌ User status check error:", error);
		return res.status(500).json(ApiResponse.error("Internal server error"));
	}
};

/**
 * Helper function to check user status in services
 */
export const validateUserStatus = async (userId: string): Promise<void> => {
	const userRepo = AppDataSource.getRepository(User);

	const user = await userRepo.findOne({
		where: { id: userId },
		select: ["id", "accountStatus", "email"],
	});

	if (!user) {
		throw new ApiException(ErrorCode.NOT_FOUND, "User not found");
	}

	switch (user.accountStatus) {
		case UserStatus.BLOCKED:
			throw new ApiException(ErrorCode.FORBIDDEN, "Account is blocked");

		case UserStatus.INACTIVE:
			throw new ApiException(ErrorCode.FORBIDDEN, "Account is inactive");

		case UserStatus.PENDING:
			throw new ApiException(ErrorCode.FORBIDDEN, "Account is pending verification");

		case UserStatus.ACTIVE:
			// OK
			break;

		default:
			throw new ApiException(ErrorCode.FORBIDDEN, "Invalid account status");
	}
};
