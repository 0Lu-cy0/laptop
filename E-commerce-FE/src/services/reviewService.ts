import api from "./api";

export interface ReviewStats {
	totalReviews: number;
	averageRating: number;
	ratingDistribution: {
		5: number;
		4: number;
		3: number;
		2: number;
		1: number;
	};
	verifiedPurchasePercentage: number;
}

export interface Review {
	id: string;
	rating: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
	status: "PENDING" | "APPROVED" | "REJECTED";
	isVerifiedPurchase: boolean;
	likeCount: number;
	dislikeCount: number;
	adminResponse?: string;
	adminResponseAt?: string;
	createdAt: string;
	updatedAt: string;
	userId: string;
	userName: string;
	userAvatar?: string;
	productId: string;
	productName: string;
	productImage?: string;
}

export interface ProductToReview {
	productId: string;
	productName: string;
	productImage?: string;
	orderId: string;
	orderDate: string;
}

export interface CreateReviewData {
	productId: string;
	rating: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
}

export interface UpdateReviewData {
	rating?: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
}

const reviewService = {
	// User: Tạo review
	createReview: async (data: CreateReviewData): Promise<Review> => {
		const response = await api.post("/reviews", data);
		return response.data.data;
	},

	// User: Cập nhật review
	updateReview: async (id: string, data: UpdateReviewData): Promise<Review> => {
		const response = await api.put(`/reviews/${id}`, data);
		return response.data.data;
	},

	// User: Xóa review
	deleteReview: async (id: string): Promise<void> => {
		await api.delete(`/reviews/${id}`);
	},

	// User: Lấy reviews của mình
	getMyReviews: async (page = 1, limit = 10) => {
		const response = await api.get("/reviews/my", { params: { page, limit } });
		return response.data.data;
	},

	// User: Lấy sản phẩm chưa review
	getProductsToReview: async (): Promise<ProductToReview[]> => {
		const response = await api.get("/reviews/products-to-review");
		return response.data.data;
	},

	// Public: Lấy reviews của sản phẩm
	getProductReviews: async (
		productId: string,
		page = 1,
		limit = 10,
		rating?: number,
		sortBy: "newest" | "oldest" | "highest" | "lowest" | "helpful" = "newest",
	) => {
		const response = await api.get(`/reviews/product/${productId}`, {
			params: { page, limit, rating, sortBy },
		});
		return response.data.data;
	},

	// Public: Lấy thống kê reviews
	getProductReviewStats: async (productId: string): Promise<ReviewStats> => {
		const response = await api.get(`/reviews/product/${productId}/stats`);
		return response.data.data;
	},

	// Like/dislike review
	likeReview: async (id: string, action: "like" | "dislike" | "remove"): Promise<Review> => {
		const response = await api.post(`/reviews/${id}/like`, { action });
		return response.data.data;
	},

	// Admin: Lấy tất cả reviews
	getAllReviews: async (page = 1, limit = 20, status?: string, productId?: string) => {
		const response = await api.get("/reviews/admin/all", {
			params: { page, limit, status, productId },
		});
		return response.data.data;
	},

	// Admin: Duyệt/từ chối review
	adminReviewAction: async (
		id: string,
		status: "PENDING" | "APPROVED" | "REJECTED",
		adminResponse?: string,
	): Promise<Review> => {
		const response = await api.put(`/reviews/admin/${id}/action`, {
			status,
			adminResponse,
		});
		return response.data.data;
	},

	// Admin: Xóa review
	adminDeleteReview: async (id: string): Promise<void> => {
		await api.delete(`/reviews/admin/${id}`);
	},
};

export default reviewService;
