import AppDataSource from "./src/config/database";
import { Review } from "./src/entities/Review";
import { ReviewStatus } from "./src/entities/Review";

async function updateReviewsStatus() {
	try {
		await AppDataSource.initialize();
		console.log("Database connected");

		const reviewRepository = AppDataSource.getRepository(Review);

		// Update tất cả review PENDING thành APPROVED
		const result = await reviewRepository
			.createQueryBuilder()
			.update(Review)
			.set({ status: ReviewStatus.APPROVED })
			.where("status = :status", { status: ReviewStatus.PENDING })
			.execute();

		console.log(`✅ Updated ${result.affected} reviews from PENDING to APPROVED`);

		await AppDataSource.destroy();
		process.exit(0);
	} catch (error) {
		console.error("❌ Error:", error);
		process.exit(1);
	}
}

updateReviewsStatus();
