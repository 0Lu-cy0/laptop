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
	// Chỉ endpoint like mới điền (FIX cụm F): reaction của chính người gọi.
	userReaction?: "like" | "dislike" | null;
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
	
	createReview: async (data: CreateReviewData): Promise<Review> => {
		const response = await api.post("/reviews", data);
		return response.data.data;
	},

	
	updateReview: async (id: string, data: UpdateReviewData): Promise<Review> => {
		const response = await api.put(`/reviews/${id}`, data);
		return response.data.data;
	},

	
	deleteReview: async (id: string): Promise<void> => {
		await api.delete(`/reviews/${id}`);
	},

	
	getMyReviews: async (page = 1, limit = 10) => {
		const response = await api.get("/reviews/my", { params: { page, limit } });
		return response.data.data;
	},

	
	getProductsToReview: async (): Promise<ProductToReview[]> => {
		const response = await api.get("/reviews/products-to-review");
		return response.data.data;
	},

	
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

	
	getProductReviewStats: async (productId: string): Promise<ReviewStats> => {
		const response = await api.get(`/reviews/product/${productId}/stats`);
		return response.data.data;
	},

	
	likeReview: async (id: string, action: "like" | "dislike" | "remove"): Promise<Review> => {
		const response = await api.post(`/reviews/${id}/like`, { action });
		return response.data.data;
	},

	
	getAllReviews: async (page = 1, limit = 20, status?: string, productId?: string) => {
		const response = await api.get("/reviews/admin/all", {
			params: { page, limit, status, productId },
		});
		return response.data.data;
	},

	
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

	
	adminDeleteReview: async (id: string): Promise<void> => {
		await api.delete(`/reviews/admin/${id}`);
	},
};

export default reviewService;
