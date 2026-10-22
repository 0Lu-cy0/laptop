/**
 * seedCatalog.ts — Seed catalog shop (sản phẩm + ảnh + review + phụ trợ).
 *
 * Chạy từ thư mục E-commerce-BE:
 *   npx ts-node src/scripts/seedCatalog.ts
 *
 * Nguyên tắc (pha seed dữ liệu testbed NCKH):
 * - Dữ liệu lấy từ ./catalogData.ts — sửa dữ liệu ở đó, không sửa file này.
 * - IDEMPOTENT: upsert theo sku (product), slug (category/brand),
 *   (productId, imageUrl) (product_images), (userId, productId) (reviews),
 *   code (coupon), email (reviewer account), (title, position) (banner).
 *   Chạy lại bao nhiêu lần cũng không nhân đôi.
 * - Chỉ THÊM/cập nhật dữ liệu của đợt này. Không DELETE bất cứ thứ gì,
 *   không đụng 2 sản phẩm seed gốc, tài khoản hay đơn hàng hiện có.
 * - Khởi tạo DataSource/env y hệt seed.ts gốc (src/config/database).
 */
import "reflect-metadata";
import bcryptjs from "bcryptjs";
import AppDataSource from "../config/database";
import { Category } from "../entities/Category";
import { Brand } from "../entities/Brand";
import { Product, ProductStatus } from "../entities/Product";
import { ProductImage } from "../entities/ProductImage";
import { Review, ReviewStatus } from "../entities/Review";
import { User } from "../entities/User";
import { Banner, BannerPosition, BannerType } from "../entities/Banner";
import { Coupon, CouponStatus, CouponType } from "../entities/Coupon";
import { UserRole, UserStatus } from "../entities";
import {
	BANNERS,
	BRANDS,
	CATEGORIES,
	COUPONS,
	ENABLE_BANNERS,
	ENABLE_COUPONS,
	ENABLE_REVIEWER_ACCOUNTS,
	PRODUCTS,
	REVIEWER_ACCOUNTS,
	CatalogProduct,
} from "./catalogData";

interface Counters {
	added: number;
	updated: number;
	skipped: number;
}

const newCounters = (): Counters => ({ added: 0, updated: 0, skipped: 0 });

function printCounters(label: string, c: Counters) {
	console.log(`  ${label}: +${c.added} thêm, ~${c.updated} cập nhật, =${c.skipped} bỏ qua`);
}

/** Nối detailSections + FAQ vào cuối description (quy ước map trường — schema_plan.md mục 4). */
function buildDescription(p: CatalogProduct): string {
	const parts = [p.description.trim()];
	if (p.detailSections?.trim()) parts.push(p.detailSections.trim());
	if (p.faq?.trim()) parts.push(`Câu hỏi thường gặp\n${p.faq.trim()}`);
	return parts.join("\n\n");
}

async function seedCatalog() {
	const stats = {
		categories: newCounters(),
		brands: newCounters(),
		reviewerAccounts: newCounters(),
		products: newCounters(),
		productImages: newCounters(),
		reviews: newCounters(),
		banners: newCounters(),
		coupons: newCounters(),
		warnings: [] as string[],
	};

	await AppDataSource.initialize();
	try {
		const categoryRepo = AppDataSource.getRepository(Category);
		const brandRepo = AppDataSource.getRepository(Brand);
		const productRepo = AppDataSource.getRepository(Product);
		const imageRepo = AppDataSource.getRepository(ProductImage);
		const reviewRepo = AppDataSource.getRepository(Review);
		const userRepo = AppDataSource.getRepository(User);
		const bannerRepo = AppDataSource.getRepository(Banner);
		const couponRepo = AppDataSource.getRepository(Coupon);

		// --- 1. Categories (upsert theo slug) --------------------------------
		for (const c of CATEGORIES) {
			const existing = await categoryRepo.findOne({ where: { slug: c.slug } });
			if (existing) {
				existing.name = c.name;
				existing.description = c.description ?? existing.description;
				existing.sortOrder = c.sortOrder ?? existing.sortOrder;
				await categoryRepo.save(existing);
				stats.categories.updated++;
			} else {
				await categoryRepo.save(
					categoryRepo.create({ name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder ?? 0 }),
				);
				stats.categories.added++;
			}
		}

		// --- 2. Brands (upsert theo slug) ------------------------------------
		for (const b of BRANDS) {
			const existing = await brandRepo.findOne({ where: { slug: b.slug } });
			if (existing) {
				existing.name = b.name;
				existing.description = b.description ?? existing.description;
				existing.country = b.country ?? existing.country;
				existing.logo = b.logo ?? existing.logo;
				existing.sortOrder = b.sortOrder ?? existing.sortOrder;
				await brandRepo.save(existing);
				stats.brands.updated++;
			} else {
				await brandRepo.save(
					brandRepo.create({
						name: b.name,
						slug: b.slug,
						description: b.description,
						country: b.country,
						logo: b.logo,
						sortOrder: b.sortOrder ?? 0,
					}),
				);
				stats.brands.added++;
			}
		}

		// --- 3. Reviewer accounts (chỉ khi bật cờ) ---------------------------
		if (ENABLE_REVIEWER_ACCOUNTS) {
			for (const acc of REVIEWER_ACCOUNTS) {
				const existing = await userRepo.findOne({ where: { email: acc.email } });
				if (existing) {
					stats.reviewerAccounts.skipped++;
					continue;
				}
				await userRepo.save(
					userRepo.create({
						userName: acc.userName,
						email: acc.email,
						password: await bcryptjs.hash(acc.password, 10),
						fullName: acc.fullName,
						role: UserRole.USER,
						accountStatus: UserStatus.ACTIVE,
					}),
				);
				stats.reviewerAccounts.added++;
			}
		}

		// --- 4. Products (upsert theo sku) + images + reviews -----------------
		for (const p of PRODUCTS) {
			const category = await categoryRepo.findOne({ where: { slug: p.categorySlug } });
			const brand = await brandRepo.findOne({ where: { slug: p.brandSlug } });
			if (!category || !brand) {
				stats.warnings.push(
					`Bỏ qua sản phẩm ${p.sku}: không thấy category slug="${p.categorySlug}" hoặc brand slug="${p.brandSlug}" trong DB/catalogData.`,
				);
				stats.products.skipped++;
				continue;
			}

			const fields = {
				sku: p.sku,
				name: p.name,
				slug: p.slug,
				description: buildDescription(p),
				specifications: p.specifications,
				price: p.price,
				discountPrice: p.discountPrice,
				stock: p.stock ?? 0,
				sold: p.sold ?? 0,
				processor: p.processor,
				ram: p.ram,
				storage: p.storage,
				graphics: p.graphics,
				screenSize: p.screenSize,
				resolution: p.resolution,
				refreshRate: p.refreshRate,
				operatingSystem: p.operatingSystem,
				weight: p.weight,
				dimensions: p.dimensions,
				color: p.color,
				battery: p.battery,
				ports: p.ports,
				thumbnailImage: p.images[0],
				imageUrls: p.images,
				status: (p.status as ProductStatus) ?? ProductStatus.ACTIVE,
				isFeatured: p.isFeatured ?? false,
				isNewArrival: p.isNewArrival ?? false,
				isBestSeller: p.isBestSeller ?? false,
				seoTitle: p.seoTitle,
				seoDescription: p.seoDescription,
				seoKeywords: p.seoKeywords,
				categoryId: category.id,
				brandId: brand.id,
			};

			let product = await productRepo.findOne({ where: { sku: p.sku } });
			if (product) {
				Object.assign(product, fields);
				product = await productRepo.save(product);
				stats.products.updated++;
			} else {
				product = await productRepo.save(productRepo.create(fields));
				stats.products.added++;
			}

			// 4a. Product images — upsert theo (productId, imageUrl)
			for (const [idx, url] of p.images.entries()) {
				const existingImage = await imageRepo.findOne({ where: { productId: product.id, imageUrl: url } });
				if (existingImage) {
					existingImage.isPrimary = idx === 0;
					existingImage.sortOrder = idx;
					existingImage.imageType = idx === 0 ? "main" : "detail";
					existingImage.altText = `${p.name} - ${idx + 1}`;
					await imageRepo.save(existingImage);
					stats.productImages.updated++;
				} else {
					await imageRepo.save(
						imageRepo.create({
							productId: product.id,
							imageUrl: url,
							altText: `${p.name} - ${idx + 1}`,
							isPrimary: idx === 0,
							sortOrder: idx,
							imageType: idx === 0 ? "main" : "detail",
						}),
					);
					stats.productImages.added++;
				}
			}

			// 4b. Reviews — 1 review/user/sản phẩm (giống ràng buộc ở review.service),
			//     kiểm tra trùng theo (userId, productId).
			let reviewsTouched = false;
			for (const r of p.reviews ?? []) {
				const reviewer = await userRepo.findOne({ where: { email: r.reviewerEmail } });
				if (!reviewer) {
					stats.warnings.push(
						`Bỏ qua review cho ${p.sku}: không thấy user "${r.reviewerEmail}" (chưa tạo hoặc cờ reviewer accounts đang tắt).`,
					);
					stats.reviews.skipped++;
					continue;
				}
				const existingReview = await reviewRepo.findOne({
					where: { userId: reviewer.id, productId: product.id },
				});
				if (existingReview) {
					existingReview.rating = r.rating;
					existingReview.title = r.title;
					existingReview.comment = r.comment;
					existingReview.pros = r.pros;
					existingReview.cons = r.cons;
					existingReview.status = ReviewStatus.APPROVED;
					await reviewRepo.save(existingReview);
					stats.reviews.updated++;
				} else {
					await reviewRepo.save(
						reviewRepo.create({
							userId: reviewer.id,
							productId: product.id,
							rating: r.rating,
							title: r.title,
							comment: r.comment,
							pros: r.pros,
							cons: r.cons,
							status: ReviewStatus.APPROVED, // review.service cũng tự duyệt khi tạo qua API
							isVerifiedPurchase: r.isVerifiedPurchase ?? false,
						}),
					);
					stats.reviews.added++;
				}
				reviewsTouched = true;
			}

			// 4c. Đồng bộ rating/reviewCount trên product từ reviews APPROVED
			//     (FE thẻ sản phẩm đọc 2 cột này trên product).
			if (reviewsTouched) {
				const approved = await reviewRepo.find({
					where: { productId: product.id, status: ReviewStatus.APPROVED },
				});
				product.reviewCount = approved.length;
				product.rating =
					approved.length > 0
						? Math.round((approved.reduce((sum, rv) => sum + rv.rating, 0) / approved.length) * 10) / 10
						: 0;
				await productRepo.save(product);
			}
		}

		// --- 5. Banners (chỉ khi bật cờ) — kiểm tra trùng theo (title, position)
		if (ENABLE_BANNERS) {
			for (const b of BANNERS) {
				const position = (b.position ?? "HERO") as BannerPosition;
				const existing = await bannerRepo.findOne({ where: { title: b.title, position } });
				if (existing) {
					existing.description = b.description ?? existing.description;
					existing.imageUrl = b.imageUrl;
					existing.mobileImageUrl = b.mobileImageUrl ?? existing.mobileImageUrl;
					existing.linkUrl = b.linkUrl ?? existing.linkUrl;
					existing.sortOrder = b.sortOrder ?? existing.sortOrder;
					existing.isActive = b.isActive ?? existing.isActive;
					await bannerRepo.save(existing);
					stats.banners.updated++;
				} else {
					await bannerRepo.save(
						bannerRepo.create({
							title: b.title,
							description: b.description,
							imageUrl: b.imageUrl,
							mobileImageUrl: b.mobileImageUrl,
							linkUrl: b.linkUrl,
							position,
							type: BannerType.IMAGE,
							sortOrder: b.sortOrder ?? 0,
							isActive: b.isActive ?? true,
						}),
					);
					stats.banners.added++;
				}
			}
		}

		// --- 6. Coupons (chỉ khi bật cờ) — upsert theo code -------------------
		if (ENABLE_COUPONS) {
			for (const c of COUPONS) {
				const fields = {
					name: c.name,
					description: c.description,
					type: c.type as CouponType,
					value: c.value,
					minOrderAmount: c.minOrderAmount,
					maxDiscountAmount: c.maxDiscountAmount,
					usageLimit: c.usageLimit,
					usageLimitPerUser: c.usageLimitPerUser,
					startDate: new Date(c.startDate),
					endDate: new Date(c.endDate),
					status: CouponStatus.ACTIVE,
					isFirstOrderOnly: c.isFirstOrderOnly ?? false,
				};
				const existing = await couponRepo.findOne({ where: { code: c.code } });
				if (existing) {
					Object.assign(existing, fields); // không đụng usedCount
					await couponRepo.save(existing);
					stats.coupons.updated++;
				} else {
					await couponRepo.save(couponRepo.create({ code: c.code, ...fields }));
					stats.coupons.added++;
				}
			}
		}

		// --- Tổng kết ----------------------------------------------------------
		console.log("📦 Seed catalog — tổng kết:");
		printCounters("categories      ", stats.categories);
		printCounters("brands          ", stats.brands);
		if (ENABLE_REVIEWER_ACCOUNTS) printCounters("reviewerAccounts", stats.reviewerAccounts);
		printCounters("products        ", stats.products);
		printCounters("productImages   ", stats.productImages);
		printCounters("reviews         ", stats.reviews);
		if (ENABLE_BANNERS) printCounters("banners         ", stats.banners);
		if (ENABLE_COUPONS) printCounters("coupons         ", stats.coupons);
		console.log(
			`  cờ: reviewerAccounts=${ENABLE_REVIEWER_ACCOUNTS}, banners=${ENABLE_BANNERS}, coupons=${ENABLE_COUPONS}`,
		);
		for (const w of stats.warnings) console.warn(`  ⚠️ ${w}`);
		console.log("✅ Seed catalog hoàn tất.");
	} finally {
		await AppDataSource.destroy();
	}
}

seedCatalog().catch((error) => {
	console.error("❌ Seed catalog thất bại:", error);
	process.exit(1);
});
