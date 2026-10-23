import { Repository, SelectQueryBuilder, QueryFailedError } from "typeorm";
import AppDataSource from "../config/database";
import { Product, ProductStatus } from "../entities/Product";
import { Category } from "../entities/Category";
import { Brand } from "../entities/Brand";
import { ProductImage } from "../entities/ProductImage";
import { Review, ReviewStatus } from "../entities/Review";
import { CartItem } from "../entities/CartItem";
import { OrderItem } from "../entities/OrderItem";
import { Wishlist } from "../entities/Wishlist";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export interface ProductFilters {
	categoryId?: string;
	brandId?: string;
	minPrice?: number;
	maxPrice?: number;
	processor?: string;
	ram?: string;
	storage?: string;
	graphics?: string;
	screenSize?: string;
	status?: ProductStatus;
	includeAllStatuses?: boolean;
	isFeatured?: boolean;
	isNewArrival?: boolean;
	isBestSeller?: boolean;
	search?: string;
}

export interface ProductSort {
	field: "name" | "price" | "createdAt" | "rating" | "sold" | "viewCount";
	order: "ASC" | "DESC";
}

export class ProductService {
	private productRepository: Repository<Product>;
	private categoryRepository: Repository<Category>;
	private brandRepository: Repository<Brand>;
	private imageRepository: Repository<ProductImage>;
	private reviewRepository: Repository<Review>;

	constructor() {
		this.productRepository = AppDataSource.getRepository(Product);
		this.categoryRepository = AppDataSource.getRepository(Category);
		this.brandRepository = AppDataSource.getRepository(Brand);
		this.imageRepository = AppDataSource.getRepository(ProductImage);
		this.reviewRepository = AppDataSource.getRepository(Review);
	}

	async getAllProducts(
		filters: ProductFilters = {},
		sort: ProductSort = { field: "createdAt", order: "DESC" },
		page: number = 1,
		limit: number = 12,
	) {
		// Defensive clamping: pagination is 1-based and limit must stay in a
		// sane range, so skip can never go negative (page=0 used to throw a 500).
		const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
		const safeLimit = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.floor(limit))) : 12;

		const queryBuilder = this.productRepository
			.createQueryBuilder("product")
			.leftJoinAndSelect("product.category", "category")
			.leftJoinAndSelect("product.brand", "brand")
			.leftJoinAndSelect("product.images", "images");

		// Hợp đồng trạng thái (A13): mặc định phía khách chỉ thấy ACTIVE.
		// - filters.status có giá trị -> lọc đúng trạng thái đó;
		// - filters.includeAllStatuses -> không giới hạn trạng thái (phía admin);
		// - còn lại -> ACTIVE như hành vi cũ.
		if (filters.status) {
			queryBuilder.where("product.status = :status", { status: filters.status });
		} else if (!filters.includeAllStatuses) {
			queryBuilder.where("product.status = :status", { status: ProductStatus.ACTIVE });
		}

		this.applyFilters(queryBuilder, filters);

		if (sort.field === "rating") {
			// D5/M2: rating hiển thị tính sống từ review APPROVED, nên sắp xếp
			// theo rating cũng dùng đúng tổng hợp sống đó (chưa có review = 0),
			// không còn ORDER BY cột tĩnh product.rating.
			queryBuilder
				.leftJoin(
					"(SELECT productId, AVG(rating) AS liveAvgRating FROM reviews WHERE status = 'APPROVED' GROUP BY productId)",
					"reviewStats",
					"reviewStats.productId = product.id",
				)
				.addSelect("COALESCE(reviewStats.liveAvgRating, 0)", "liveRatingSort")
				.orderBy("liveRatingSort", sort.order)
				.addOrderBy("product.id", "ASC");
		} else {
			queryBuilder.orderBy(`product.${sort.field}`, sort.order);
		}

		const skip = (safePage - 1) * safeLimit;
		queryBuilder.skip(skip).take(safeLimit);

		const [products, total] = await queryBuilder.getManyAndCount();

		const reviewStats = await this.getApprovedReviewStats(products.map((p) => p.id));

		return {
			products: products.map((product) => this.formatProduct(product, reviewStats.get(product.id))),
			pagination: {
				page: safePage,
				limit: safeLimit,
				total,
				totalPages: Math.ceil(total / safeLimit),
			},
		};
	}

	async getProductById(id: string) {
		const product = await this.productRepository
			.createQueryBuilder("product")
			.leftJoinAndSelect("product.category", "category")
			.leftJoinAndSelect("product.brand", "brand")
			.leftJoinAndSelect("product.images", "images", "images.sortOrder")
			.leftJoinAndSelect("product.reviews", "reviews", "reviews.status = :reviewStatus", {
				reviewStatus: "APPROVED",
			})
			.leftJoinAndSelect("reviews.user", "reviewUser")
			.where("product.id = :id", { id })
			.getOne();

		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		await this.productRepository.increment({ id }, "viewCount", 1);

		return this.formatProductDetail(product, this.computeReviewStats(product.reviews));
	}

	async getProductBySlug(slug: string) {
		const product = await this.productRepository
			.createQueryBuilder("product")
			.leftJoinAndSelect("product.category", "category")
			.leftJoinAndSelect("product.brand", "brand")
			.leftJoinAndSelect("product.images", "images")
			.leftJoinAndSelect("product.reviews", "reviews", "reviews.status = :reviewStatus", {
				reviewStatus: "APPROVED",
			})
			.leftJoinAndSelect("reviews.user", "reviewUser")
			.where("product.slug = :slug AND product.status = :status", {
				slug,
				status: ProductStatus.ACTIVE,
			})
			.getOne();

		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		await this.productRepository.increment({ id: product.id }, "viewCount", 1);

		return this.formatProductDetail(product, this.computeReviewStats(product.reviews));
	}

	async createProduct(data: {
		name: string;
		sku: string;
		slug: string;
		description: string;
		specifications?: string;
		price: number;
		discountPrice?: number;
		stock: number;
		categoryId?: string;
		brandId?: string;
		categoryName?: string;
		brandName?: string;
		processor?: string;
		ram?: string;
		storage?: string;
		graphics?: string;
		screenSize?: string;
		resolution?: string;
		refreshRate?: string;
		operatingSystem?: string;
		weight?: number;
		dimensions?: string;
		color?: string;
		battery?: string;
		ports?: string;
		images?: string[];
		thumbnailImage?: string;
		status?: ProductStatus;
		isFeatured?: boolean;
		isNewArrival?: boolean;
		isBestSeller?: boolean;
		seoTitle?: string;
		seoDescription?: string;
		seoKeywords?: string;
	}) {
		const { brandId, categoryId } = await this.resolveBrandAndCategory({
			brandId: data.brandId,
			brandName: data.brandName,
			categoryId: data.categoryId,
			categoryName: data.categoryName,
		});

		const existing = await this.productRepository
			.createQueryBuilder("product")
			.where("product.sku = :sku OR product.slug = :slug", {
				sku: data.sku,
				slug: data.slug,
			})
			.getOne();

		if (existing) {
			throw new ApiException(ErrorCode.PRODUCT_ALREADY_EXISTS, "Product SKU or slug already exists");
		}

		const { images, brandName, categoryName, ...productData } = data;
		const product = this.productRepository.create({
			...productData,
			brandId,
			categoryId,
		});
		const savedProduct = await this.productRepository.save(product);

		if (images && images.length > 0) {
			await this.addProductImages(savedProduct.id, images);
		}

		return this.getProductById(savedProduct.id);
	}

	async updateProduct(
		id: string,
		data: Partial<{
			name: string;
			sku: string;
			slug: string;
			description: string;
			specifications: string;
			price: number;
			discountPrice: number;
			stock: number;
			categoryId?: string;
			brandId?: string;
			categoryName?: string;
			brandName?: string;
			processor: string;
			ram: string;
			storage: string;
			graphics: string;
			screenSize: string;
			resolution: string;
			refreshRate: string;
			operatingSystem: string;
			weight: number;
			dimensions: string;
			color: string;
			battery: string;
			ports: string;
			thumbnailImage: string;
			status: ProductStatus;
			isFeatured: boolean;
			isNewArrival: boolean;
			isBestSeller: boolean;
			seoTitle: string;
			seoDescription: string;
			seoKeywords: string;
		}>,
	) {
		const product = await this.productRepository.findOne({ where: { id } });
		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		let updateData = { ...data };

		if (data.brandName || data.categoryName || data.brandId || data.categoryId) {
			const resolved = await this.resolveBrandAndCategory({
				brandId: data.brandId,
				brandName: data.brandName,
				categoryId: data.categoryId,
				categoryName: data.categoryName,
			});

			updateData.categoryId = resolved.categoryId;
			updateData.brandId = resolved.brandId;

			delete updateData.brandName;
			delete updateData.categoryName;
		}

		if (data.sku || data.slug) {
			const existing = await this.productRepository
				.createQueryBuilder("product")
				.where("(product.sku = :sku OR product.slug = :slug) AND product.id != :id", {
					sku: data.sku || product.sku,
					slug: data.slug || product.slug,
					id,
				})
				.getOne();

			if (existing) {
				throw new ApiException(ErrorCode.PRODUCT_ALREADY_EXISTS, "Product SKU or slug already exists");
			}
		}

		const { images, category, brand, reviews, ...safeData } = updateData as any;

		if (Object.keys(safeData).length > 0) {
			Object.assign(product, safeData);
			await this.productRepository.save(product);
		}

		return this.getProductById(id);
	}

	async deleteProduct(id: string) {
		const product = await this.productRepository.findOne({
			where: { id },
			relations: ["images"],
		});

		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		// Sản phẩm còn dữ liệu liên quan (giỏ/đơn/đánh giá/yêu thích) thì FK ở DB
		// chặn xoá cứng — trước đây lỗi FK tràn lên thành 500 INTERNAL_ERROR nuốt
		// nguyên nhân (lỗi A2). Đếm trước và trả 409 kèm lý do rõ ràng.
		const [cartItemCount, orderItemCount, reviewCount, wishlistCount] = await Promise.all([
			AppDataSource.getRepository(CartItem).count({ where: { productId: id } }),
			AppDataSource.getRepository(OrderItem).count({ where: { productId: id } }),
			this.reviewRepository.count({ where: { productId: id } }),
			AppDataSource.getRepository(Wishlist).count({ where: { productId: id } }),
		]);

		const blockers: string[] = [];
		if (cartItemCount > 0) blockers.push(`${cartItemCount} cart item(s)`);
		if (orderItemCount > 0) blockers.push(`${orderItemCount} order item(s)`);
		if (reviewCount > 0) blockers.push(`${reviewCount} review(s)`);
		if (wishlistCount > 0) blockers.push(`${wishlistCount} wishlist item(s)`);

		if (blockers.length > 0) {
			throw new ApiException(
				ErrorCode.PRODUCT_HAS_RELATIONS,
				`Cannot delete product with related data: ${blockers.join(", ")}. Remove the related data first, or set the product status to INACTIVE instead.`,
			);
		}

		if (product.images && product.images.length > 0) {
			await this.imageRepository.delete({ productId: id });
		}

		try {
			await this.productRepository.delete(id);
		} catch (error) {
			// Lớp bảo hiểm: FK phát sinh giữa lúc đếm và lúc xoá vẫn phải trả 409
			// có lý do, không để lọt 500 nuốt nguyên nhân.
			if (error instanceof QueryFailedError) {
				throw new ApiException(
					ErrorCode.PRODUCT_HAS_RELATIONS,
					"Cannot delete product with related data. Remove the related data first, or set the product status to INACTIVE instead.",
				);
			}
			throw error;
		}
		return { message: "Product deleted successfully" };
	}

	async addProductImages(productId: string, imageUrls: string[]) {
		const product = await this.productRepository.findOne({ where: { id: productId } });
		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		const images = imageUrls.map((url, index) =>
			this.imageRepository.create({
				productId,
				imageUrl: url,
				isPrimary: index === 0,
				sortOrder: index,
			}),
		);

		return await this.imageRepository.save(images);
	}

	async removeProductImage(productId: string, imageId: string) {
		const image = await this.imageRepository.findOne({
			where: { id: imageId, productId },
		});

		if (!image) {
			throw new ApiException(ErrorCode.IMAGE_NOT_FOUND, "Image not found");
		}

		await this.imageRepository.delete(imageId);
		return { message: "Image removed successfully" };
	}

	private applyFilters(queryBuilder: SelectQueryBuilder<Product>, filters: ProductFilters) {
		if (filters.categoryId) {
			queryBuilder.andWhere("product.categoryId = :categoryId", {
				categoryId: filters.categoryId,
			});
		}

		if (filters.brandId) {
			queryBuilder.andWhere("product.brandId = :brandId", {
				brandId: filters.brandId,
			});
		}

		if (filters.minPrice !== undefined) {
			queryBuilder.andWhere("product.price >= :minPrice", {
				minPrice: filters.minPrice,
			});
		}

		if (filters.maxPrice !== undefined) {
			queryBuilder.andWhere("product.price <= :maxPrice", {
				maxPrice: filters.maxPrice,
			});
		}

		if (filters.processor) {
			queryBuilder.andWhere("product.processor LIKE :processor", {
				processor: `%${filters.processor}%`,
			});
		}

		if (filters.ram) {
			queryBuilder.andWhere("product.ram LIKE :ram", {
				ram: `%${filters.ram}%`,
			});
		}

		if (filters.storage) {
			queryBuilder.andWhere("product.storage LIKE :storage", {
				storage: `%${filters.storage}%`,
			});
		}

		if (filters.graphics) {
			queryBuilder.andWhere("product.graphics LIKE :graphics", {
				graphics: `%${filters.graphics}%`,
			});
		}

		if (filters.screenSize) {
			queryBuilder.andWhere("product.screenSize = :screenSize", {
				screenSize: filters.screenSize,
			});
		}

		if (filters.isFeatured !== undefined) {
			queryBuilder.andWhere("product.isFeatured = :isFeatured", {
				isFeatured: filters.isFeatured,
			});
		}

		if (filters.isNewArrival !== undefined) {
			queryBuilder.andWhere("product.isNewArrival = :isNewArrival", {
				isNewArrival: filters.isNewArrival,
			});
		}

		if (filters.isBestSeller !== undefined) {
			queryBuilder.andWhere("product.isBestSeller = :isBestSeller", {
				isBestSeller: filters.isBestSeller,
			});
		}

		if (filters.search) {
			queryBuilder.andWhere(
				"(product.name LIKE :search OR product.description LIKE :search OR product.sku LIKE :search)",
				{ search: `%${filters.search}%` },
			);
		}
	}

	// rating/reviewCount in every product response come from APPROVED reviews
	// computed on read (single source of truth = the reviews table). The static
	// Product.rating / Product.reviewCount columns are no longer read here.
	private formatProduct(product: Product, reviewStats?: { rating: number; reviewCount: number }) {
		return {
			id: product.id,
			name: product.name,
			sku: product.sku,
			slug: product.slug,
			// A12: form sửa ở admin lấy dữ liệu từ dòng danh sách — danh sách
			// phải trả description, nếu không form luôn trống mô tả và bị chặn.
			description: product.description,
			price: product.price,
			discountPrice: product.discountPrice,
			thumbnailImage: product.thumbnailImage,
			rating: reviewStats?.rating ?? 0,
			reviewCount: reviewStats?.reviewCount ?? 0,
			stock: product.stock,
			sold: product.sold,
			isFeatured: product.isFeatured,
			isNewArrival: product.isNewArrival,
			isBestSeller: product.isBestSeller,
			// A13: admin cần thấy trạng thái từng sản phẩm trong danh sách.
			status: product.status,
			category: {
				id: product.category.id,
				name: product.category.name,
				slug: product.category.slug,
			},
			brand: {
				id: product.brand.id,
				name: product.brand.name,
				slug: product.brand.slug,
				logo: product.brand.logo,
			},
			createdAt: product.createdAt,
		};
	}

	private formatProductDetail(product: Product, reviewStats?: { rating: number; reviewCount: number }) {
		return {
			id: product.id,
			name: product.name,
			sku: product.sku,
			slug: product.slug,
			description: product.description,
			price: product.price,
			discountPrice: product.discountPrice,
			stock: product.stock,
			sold: product.sold,
			processor: product.processor,
			ram: product.ram,
			storage: product.storage,
			graphics: product.graphics,
			screenSize: product.screenSize,
			refreshRate: product.refreshRate,
			operatingSystem: product.operatingSystem,
			color: product.color,
			weight: product.weight,
			thumbnailImage: product.thumbnailImage,
			rating: reviewStats?.rating ?? 0,
			reviewCount: reviewStats?.reviewCount ?? 0,
			status: product.status,
			category: {
				id: product.category.id,
				name: product.category.name,
				slug: product.category.slug,
			},
			brand: {
				id: product.brand.id,
				name: product.brand.name,
				slug: product.brand.slug,
				logo: product.brand.logo,
			},
			images: product.images?.sort((a, b) => a.sortOrder - b.sortOrder) || [],
			reviews:
				product.reviews?.map((review) => ({
					id: review.id,
					rating: review.rating,
					title: review.title,
					comment: review.comment,
					user: {
						id: review.user.id,
						fullName: review.user.fullName,
						avatar: review.user.avatar,
					},
					createdAt: review.createdAt,
				})) || [],
			createdAt: product.createdAt,
		};
	}

	private computeReviewStats(reviews?: Review[]): { rating: number; reviewCount: number } {
		const approved = reviews ?? [];
		const reviewCount = approved.length;
		const rating =
			reviewCount > 0
				? Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
				: 0;
		return { rating, reviewCount };
	}

	private async getApprovedReviewStats(
		productIds: string[],
	): Promise<Map<string, { rating: number; reviewCount: number }>> {
		const stats = new Map<string, { rating: number; reviewCount: number }>();
		if (productIds.length === 0) return stats;

		const rows = await this.reviewRepository
			.createQueryBuilder("review")
			.select("review.productId", "productId")
			.addSelect("COUNT(review.id)", "reviewCount")
			.addSelect("AVG(review.rating)", "avgRating")
			.where("review.status = :status", { status: ReviewStatus.APPROVED })
			.andWhere("review.productId IN (:...productIds)", { productIds })
			.groupBy("review.productId")
			.getRawMany();

		for (const row of rows) {
			const avg = parseFloat(row.avgRating ?? "0");
			stats.set(row.productId, {
				reviewCount: parseInt(row.reviewCount, 10) || 0,
				rating: Number.isFinite(avg) ? Math.round(avg * 10) / 10 : 0,
			});
		}

		return stats;
	}
	private async findOrCreateBrand(brandName: string): Promise<Brand> {
		let brand = await this.brandRepository
			.createQueryBuilder("brand")
			.where("LOWER(brand.name) = LOWER(:name)", { name: brandName.trim() })
			.getOne();

		if (!brand) {
			const newBrand = this.brandRepository.create({
				name: brandName.trim(),
				slug: this.generateSlug(brandName),
				description: `${brandName} brand`,
				isActive: true,
			});
			brand = await this.brandRepository.save(newBrand);
		}

		return brand;
	}

	private async findOrCreateCategory(categoryName: string): Promise<Category> {
		let category = await this.categoryRepository
			.createQueryBuilder("category")
			.where("LOWER(category.name) = LOWER(:name)", { name: categoryName.trim() })
			.getOne();

		if (!category) {
			const newCategory = this.categoryRepository.create({
				name: categoryName.trim(),
				slug: this.generateSlug(categoryName),
				description: `${categoryName} category`,
				isActive: true,
			});
			category = await this.categoryRepository.save(newCategory);
		}

		return category;
	}

	private async resolveBrandAndCategory(data: {
		brandId?: string;
		brandName?: string;
		categoryId?: string;
		categoryName?: string;
	}): Promise<{ brandId: string; categoryId: string }> {
		let brandId: string;
		let categoryId: string;

		if (data.brandName) {
			const brand = await this.findOrCreateBrand(data.brandName);
			brandId = brand.id;
		} else if (data.brandId) {
			const brand = await this.brandRepository.findOne({
				where: { id: data.brandId },
			});
			if (!brand) {
				throw new ApiException(ErrorCode.BRAND_NOT_FOUND, "Brand not found");
			}
			brandId = data.brandId;
		} else {
			throw new ApiException(ErrorCode.BAD_REQUEST, "brandName hoặc brandId là bắt buộc");
		}

		if (data.categoryName) {
			const category = await this.findOrCreateCategory(data.categoryName);
			categoryId = category.id;
		} else if (data.categoryId) {
			const category = await this.categoryRepository.findOne({
				where: { id: data.categoryId },
			});
			if (!category) {
				throw new ApiException(ErrorCode.CATEGORY_NOT_FOUND, "Category not found");
			}
			categoryId = data.categoryId;
		} else {
			throw new ApiException(ErrorCode.BAD_REQUEST, "categoryName hoặc categoryId là bắt buộc");
		}

		return { brandId, categoryId };
	}

	private generateSlug(text: string): string {
		return text
			.toLowerCase()
			.trim()
			.replace(/[\s\W-]+/g, "-")
			.replace(/^-+|-+$/g, "");
	}
}
