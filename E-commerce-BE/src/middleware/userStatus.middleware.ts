import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { User } from "../entities/User";
import { UserStatus } from "../common/UserStatus";
import ApiResponse from "../dto/res/api.response";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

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

		switch (user.accountStatus) {
			case UserStatus.BLOCKED:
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
				break;

			default:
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

		(req as any).activeUser = user;
		next();
	} catch (error) {
		console.error("❌ User status check error:", error);
		return res.status(500).json(ApiResponse.error("Internal server error"));
	}
};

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
			break;

		default:
			throw new ApiException(ErrorCode.FORBIDDEN, "Invalid account status");
	}
};
