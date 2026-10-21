import { Request, Response } from "express";
import UserService from "../services/user.service";
import ApiResponse from "../dto/res/api.response";
import { CreateAddressReq, UpdateAddressReq } from "../dto/req/address.req";

export const profile = async (req: Request, res: Response) => {
	// Lấy userId từ token (đã được set trong authMiddleware)
	const userId = (req as any).user?.userId;

	if (!userId) {
		return res.status(401).json(ApiResponse.error("Unauthorized", 401));
	}

	const userProfile = await UserService.getProfile(userId);
	// Trả về dữ liệu chuẩn: đóng trong object { user: ... }
	return res.status(200).json(ApiResponse.success({ user: userProfile }, "Profile retrieved successfully"));
};

// lấy user theo id
export const getUserById = async (req: Request, res: Response) => {
	const { id } = req.params;
	const user = await UserService.getUserById(id);
	return res.status(200).json(new ApiResponse(true, "User retrieved successfully", 200, undefined, user));
};

// update profile
export const updateProfile = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const updateData = req.body;
	const file = req.file as Express.Multer.File | undefined;
	const updatedUser = await UserService.updateProfile(userId, updateData, file);
	return res.status(200).json(new ApiResponse(true, "Profile updated successfully", 200, undefined, updatedUser));
};
// lấy all users (admin only)
export const getAllUsers = async (req: Request, res: Response) => {
	const page = parseInt(req.query.page as string) || 1;
	const limit = parseInt(req.query.limit as string) || 10;
	const { role, status } = req.query;

	// Kiểm tra quyền admin
	const user = (req as any).user;
	const userRole = user?.role;
	if (userRole !== "admin") {
		return res.status(403).json(new ApiResponse(false, "Forbidden - Admin access required", 403));
	}

	const result = await UserService.getAllUsers(page, limit, {
		role: role as string,
		status: status as string,
	});
	return res.status(200).json(new ApiResponse(true, "Users retrieved successfully", 200, undefined, result));
};

// lấy ra lịch sử avatar
export const getAvatarHistory = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;

	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const history = await UserService.getAvatarHistory(userId);
	return res
		.status(200)
		.json(new ApiResponse(true, "Avatar history retrieved successfully", 200, undefined, history));
};

// Đổi mật khẩu
export const changePassword = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	const { currentPassword, newPassword } = req.body;

	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	await UserService.changePassword(userId, currentPassword, newPassword);
	return res.status(200).json(
		ApiResponse.success(
			{
				userId,
				changedAt: new Date().toISOString(),
			},
			"Password changed successfully",
		),
	);
};

// Quản lý địa chỉ
export const getAddresses = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const addressListRes = await UserService.getAddresses(userId);
	return res.status(200).json(ApiResponse.success(addressListRes.toApiFormat(), "Addresses retrieved successfully"));
};

export const addAddress = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const addressReq = req.body as CreateAddressReq;
	const addressRes = await UserService.addAddress(userId, addressReq);
	return res.status(201).json(ApiResponse.success(addressRes.toApiFormat(), "Address added successfully"));
};

export const updateAddress = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	const { id } = req.params;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const updateReq = req.body as UpdateAddressReq;
	const addressRes = await UserService.updateAddress(userId, id, updateReq);
	return res.status(200).json(ApiResponse.success(addressRes.toApiFormat(), "Address updated successfully"));
};

export const deleteAddress = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	const { id } = req.params;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	await UserService.deleteAddress(userId, id);
	return res.status(200).json(
		ApiResponse.success(
			{
				userId,
				addressId: id,
				deletedAt: new Date().toISOString(),
				status: "deleted",
			},
			"Address deleted successfully",
		),
	);
};

// ✅ REMOVED - Wishlist APIs đã được xóa

// ✅ REMOVED - Order controllers đã được xóa vì trùng lặp
// - getUserOrders -> USE OrderController.getMyOrders
// - getOrderDetail -> USE OrderController.getOrderById
// - cancelOrder -> USE OrderController.cancelOrder

// Quản lý đánh giá
export const getUserReviews = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(new ApiResponse(false, "Unauthorized", 401));
	}

	const reviews = await UserService.getUserReviews(userId);
	return res.status(200).json(
		ApiResponse.success(
			{
				reviews,
				total: reviews.length,
				userId,
				retrievedAt: new Date().toISOString(),
			},
			"Reviews retrieved successfully",
		),
	);
};

// Admin functions
export const updateUserStatus = async (req: Request, res: Response) => {
	const user = (req as any).user;
	const userRole = user?.role;
	if (userRole !== "admin") {
		return res.status(403).json(new ApiResponse(false, "Forbidden - Admin access required", 403));
	}

	const { id } = req.params;
	const { status } = req.body;
	const result = await UserService.updateUserStatus(id, status);
	return res.status(200).json(
		ApiResponse.success(
			{
				user: result,
				userId: id,
				newStatus: status,
				updatedAt: new Date().toISOString(),
				updatedBy: (req as any).user?.userId,
			},
			"User status updated successfully",
		),
	);
};

// Get default address
export const getDefaultAddress = async (req: Request, res: Response) => {
	const userId = (req as any).user?.userId;
	if (!userId) {
		return res.status(401).json(ApiResponse.error("Unauthorized", 401));
	}

	const defaultAddress = await UserService.getDefaultAddress(userId);
	if (!defaultAddress) {
		return res.status(404).json(ApiResponse.error("No default address found", 404));
	}

	return res.status(200).json(ApiResponse.success(defaultAddress, "Default address retrieved successfully"));
};
