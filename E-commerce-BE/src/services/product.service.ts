import { Repository, SelectQueryBuilder } from "typeorm";
import AppDataSource from "../config/database";
import { Product, ProductStatus } from "../entities/Product";
import { Category } from "../entities/Category";
import { Brand } from "../entities/Brand";
import { ProductImage } from "../entities/ProductImage";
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

	constructor() {
		this.productRepository = AppDataSource.getRepository(Product);
		this.categoryRepository = AppDataSource.getRepository(Category);
		this.brandRepository = AppDataSource.getRepository(Brand);
		this.imageRepository = AppDataSource.getRepository(ProductImage);
	}

	async getAllProducts(
		filters: ProductFilters = {},
		sort: ProductSort = { field: "createdAt", order: "DESC" },
		page: number = 1,
		limit: number = 12,
	) {
		const queryBuilder = this.productRepository
			.createQueryBuilder("product")
			.leftJoinAndSelect("product.category", "category")
			.leftJoinAndSelect("product.brand", "brand")
			.leftJoinAndSelect("product.images", "images")
			.where("product.status = :status", { status: ProductStatus.ACTIVE });

		// Apply filters
		this.applyFilters(queryBuilder, filters);

		// Apply sorting
		queryBuilder.orderBy(`product.${sort.field}`, sort.order);

		// Pagination
		const skip = (page - 1) * limit;
		queryBuilder.skip(skip).take(limit);

		const [products, total] = await queryBuilder.getManyAndCount();

		return {
			products: products.map(this.formatProduct),
			pagination: {
				page,
				limit,
				total,
				totalPages: Math.ceil(total / limit),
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

		// Increment view count
		await this.productRepository.increment({ id }, "viewCount", 1);

		return this.formatProductDetail(product);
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

		// Increment view count
		await this.productRepository.increment({ id: product.id }, "viewCount", 1);

		return this.formatProductDetail(product);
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
		// Flexible brand/category resolution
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
		// Resolve brandId và categoryId từ tên hoặc ID
		const { brandId, categoryId } = await this.resolveBrandAndCategory({
			brandId: data.brandId,
			brandName: data.brandName,
			categoryId: data.categoryId,
			categoryName: data.categoryName,
		});

		// Check if SKU or slug exists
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

		// Separate images and remove brandName/categoryName, then add resolved IDs
		const { images, brandName, categoryName, ...productData } = data;
		const product = this.productRepository.create({
			...productData,
			brandId,
			categoryId,
		});
		const savedProduct = await this.productRepository.save(product);

		// Handle images if provided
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
			// Flexible brand/category resolution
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

		// Resolve brandId và categoryId nếu có brandName hoặc categoryName
		if (data.brandName || data.categoryName || data.brandId || data.categoryId) {
			const resolved = await this.resolveBrandAndCategory({
				brandId: data.brandId,
				brandName: data.brandName,
				categoryId: data.categoryId,
				categoryName: data.categoryName,
			});

			// Override với resolved IDs
			updateData.categoryId = resolved.categoryId;
			updateData.brandId = resolved.brandId;

			// Remove name fields từ update data
			delete updateData.brandName;
			delete updateData.categoryName;
		}

		// Check SKU/slug conflicts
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

		// Filter out any relation fields that might cause issues
		const { images, category, brand, reviews, ...safeData } = updateData as any;

		// Only update if there's actual data to update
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

		// Delete associated images
		if (product.images && product.images.length > 0) {
			await this.imageRepository.delete({ productId: id });
		}

		await this.productRepository.delete(id);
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

	private formatProduct(product: Product) {
		return {
			id: product.id,
			name: product.name,
			sku: product.sku,
			slug: product.slug,
			price: product.price,
			discountPrice: product.discountPrice,
			thumbnailImage: product.thumbnailImage,
			rating: product.rating,
			reviewCount: product.reviewCount,
			stock: product.stock,
			sold: product.sold,
			isFeatured: product.isFeatured,
			isNewArrival: product.isNewArrival,
			isBestSeller: product.isBestSeller,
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

	private formatProductDetail(product: Product) {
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
			rating: product.rating,
			reviewCount: product.reviewCount,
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

	/**
	 * Helper: Tìm hoặc tạo brand từ tên
	 */
	private async findOrCreateBrand(brandName: string): Promise<Brand> {
		// Tìm brand theo tên (case-insensitive)
		let brand = await this.brandRepository
			.createQueryBuilder("brand")
			.where("LOWER(brand.name) = LOWER(:name)", { name: brandName.trim() })
			.getOne();

		if (!brand) {
			// Tạo brand mới nếu chưa tồn tại
			const newBrand = this.brandRepository.create({
				name: brandName.trim(),
				slug: this.generateSlug(brandName),
				description: `${brandName} brand`,
				isActive: true,
			});
			brand = await this.brandRepository.save(newBrand);
			console.log(`✅ Created new brand: ${brandName}`);
		}

		return brand;
	}

	/**
	 * Helper: Tìm hoặc tạo category từ tên
	 */
	private async findOrCreateCategory(categoryName: string): Promise<Category> {
		// Tìm category theo tên (case-insensitive)
		let category = await this.categoryRepository
			.createQueryBuilder("category")
			.where("LOWER(category.name) = LOWER(:name)", { name: categoryName.trim() })
			.getOne();

		if (!category) {
			// Tạo category mới nếu chưa tồn tại
			const newCategory = this.categoryRepository.create({
				name: categoryName.trim(),
				slug: this.generateSlug(categoryName),
				description: `${categoryName} category`,
				isActive: true,
			});
			category = await this.categoryRepository.save(newCategory);
			console.log(`✅ Created new category: ${categoryName}`);
		}

		return category;
	}

	/**
	 * Helper: Resolve brandId và categoryId từ tên hoặc ID
	 */
	private async resolveBrandAndCategory(data: {
		brandId?: string;
		brandName?: string;
		categoryId?: string;
		categoryName?: string;
	}): Promise<{ brandId: string; categoryId: string }> {
		let brandId: string;
		let categoryId: string;

		// Resolve Brand
		if (data.brandName) {
			const brand = await this.findOrCreateBrand(data.brandName);
			brandId = brand.id;
		} else if (data.brandId) {
			// Verify brandId tồn tại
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

		// Resolve Category
		if (data.categoryName) {
			const category = await this.findOrCreateCategory(data.categoryName);
			categoryId = category.id;
		} else if (data.categoryId) {
			// Verify categoryId tồn tại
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

	/**
	 * Helper: Tạo slug từ text
	 */
	private generateSlug(text: string): string {
		return text
			.toLowerCase()
			.trim()
			.replace(/[\s\W-]+/g, "-")
			.replace(/^-+|-+$/g, "");
	}
}
