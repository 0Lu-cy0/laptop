import "reflect-metadata";
import { Entity, Column, ManyToOne, JoinColumn, Unique } from "typeorm";
import { AbstractEntity } from "./AbstractEntity";
import { Review } from "./Review";
import { User } from "./User";

export enum ReviewReaction {
	LIKE = "like",
	DISLIKE = "dislike",
}

// One reaction row per (review, user): the unique constraint is what makes
// per-user like/dislike de-duplication enforceable at the database level.
// Review.likeCount / dislikeCount remain denormalized counters, adjusted by
// deltas in ReviewService.likeReview whenever this row changes.
@Entity("review_likes")
@Unique(["reviewId", "userId"])
export class ReviewLike extends AbstractEntity {
	@Column({ type: "enum", enum: ReviewReaction })
	value!: ReviewReaction;

	@ManyToOne(() => Review, { onDelete: "CASCADE" })
	@JoinColumn({ name: "reviewId" })
	review!: Review;

	@Column({ type: "uuid" })
	reviewId!: string;

	@ManyToOne(() => User, { onDelete: "CASCADE" })
	@JoinColumn({ name: "userId" })
	user!: User;

	@Column({ type: "uuid" })
	userId!: string;
}
