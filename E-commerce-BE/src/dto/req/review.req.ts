import { ReviewStatus } from "../../entities/Review";

export class CreateReviewReq {
	productId!: string;
	rating!: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
}

export class UpdateReviewReq {
	rating?: number;
	title?: string;
	comment?: string;
	images?: string[];
	pros?: string[];
	cons?: string[];
}

export class AdminReviewActionReq {
	status!: ReviewStatus;
	adminResponse?: string;
}

export class ReviewLikeActionReq {
	action!: "like" | "dislike" | "remove";
}
