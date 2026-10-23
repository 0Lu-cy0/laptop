import { Review, ReviewStatus } from "../../entities/Review";

export class ReviewRes {
	id!: string;
	rating!: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
	status!: ReviewStatus;
	isVerifiedPurchase!: boolean;
	likeCount!: number;
	dislikeCount!: number;
	// Only populated by the like endpoint: the calling user's own reaction
	// after the call ("like" | "dislike" | null). Undefined elsewhere.
	userReaction?: "like" | "dislike" | null;
	adminResponse?: string;
	adminResponseAt?: Date;
	createdAt!: Date;
	updatedAt!: Date;

	userId!: string;
	userName!: string;
	userAvatar?: string;

	productId!: string;
	productName!: string;
	productImage?: string;

	constructor(review: Review) {
		this.id = review.id;
		this.rating = review.rating;
		this.title = review.title;
		this.comment = review.comment;
		this.images = review.images;
		this.pros = review.pros;
		this.cons = review.cons;
		this.status = review.status;
		this.isVerifiedPurchase = review.isVerifiedPurchase;
		this.likeCount = review.likeCount;
		this.dislikeCount = review.dislikeCount;
		this.adminResponse = review.adminResponse;
		this.adminResponseAt = review.adminResponseAt;
		this.createdAt = review.createdAt;
		this.updatedAt = review.updatedAt;

		if (review.user) {
			this.userId = review.user.id;
			this.userName = review.user.fullName || review.user.userName;
			this.userAvatar = review.user.avatar;
		}

		if (review.product) {
			this.productId = review.product.id;
			this.productName = review.product.name;
			this.productImage = review.product.images?.[0]?.imageUrl || "";
		}
	}
}

export class ReviewStatsRes {
	totalReviews!: number;
	averageRating!: number;
	ratingDistribution!: {
		5: number;
		4: number;
		3: number;
		2: number;
		1: number;
	};
	verifiedPurchasePercentage!: number;
}
