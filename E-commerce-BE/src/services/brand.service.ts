import { Repository } from "typeorm";
import AppDataSource from "../config/database";
import { Brand } from "../entities/Brand";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { BrandRes, BrandListRes } from "../dto/res/brand.res";
import { CreateBrandReq, UpdateBrandReq, BrandQueryReq } from "../dto/req/brand.req";
import { UserUtils } from "../utils/validation/convertUsername";

export class BrandService {
	private brandRepository: Repository<Brand>;

	constructor() {
		this.brandRepository = AppDataSource.getRepository(Brand);
	}

	async getAllBrands(query: BrandQueryReq): Promise<BrandListRes> {
		const { isActive, search, page, limit } = query;

		const queryBuilder = this.brandRepository
			.createQueryBuilder("brand")
			.leftJoinAndSelect("brand.products", "products")
			.orderBy("brand.sortOrder", "ASC")
			.addOrderBy("brand.name", "ASC");

		if (isActive !== undefined) {
			queryBuilder.andWhere("brand.isActive = :isActive", { isActive });
		}

		if (search) {
			queryBuilder.andWhere(
				"(brand.name LIKE :search OR brand.description LIKE :search OR brand.country LIKE :search)",
				{ search: `%${search}%` },
			);
		}

		// Pagination
		const offset = (page - 1) * limit;
		queryBuilder.skip(offset).take(limit);

		const [brands, total] = await queryBuilder.getManyAndCount();

		const brandsWithCount = brands.map((brand) =>
			Object.assign(brand, { productCount: brand.products?.length || 0 }),
		);

		return BrandListRes.fromEntities(brandsWithCount, total, page, limit);
	}

	// Lấy danh sách brands đơn giản cho dropdown (chỉ id và name)
	async getSimpleBrands(isActive?: boolean): Promise<Array<{ id: string; name: string }>> {
		const queryBuilder = this.brandRepository
			.createQueryBuilder("brand")
			.select(["brand.id", "brand.name"])
			.orderBy("brand.sortOrder", "ASC")
			.addOrderBy("brand.name", "ASC");

		if (isActive !== undefined) {
			queryBuilder.where("brand.isActive = :isActive", { isActive });
		}

		const brands = await queryBuilder.getMany();

		return brands.map((brand) => ({
			id: brand.id,
			name: brand.name,
		}));
	}

	async getBrandById(id: string): Promise<BrandRes> {
		const brand = await this.brandRepository
			.createQueryBuilder("brand")
			.leftJoinAndSelect("brand.products", "products")
			.where("brand.id = :id", { id })
			.getOne();

		if (!brand) {
			throw new ApiException(ErrorCode.BRAND_NOT_FOUND, "Brand not found");
		}

		const brandWithCount = Object.assign(brand, {
			productCount: brand.products?.length || 0,
		});

		return BrandRes.fromEntity(brandWithCount);
	}

	async getBrandBySlug(slug: string): Promise<BrandRes> {
		const brand = await this.brandRepository
			.createQueryBuilder("brand")
			.leftJoinAndSelect("brand.products", "products")
			.where("brand.slug = :slug AND brand.isActive = true", { slug })
			.getOne();

		if (!brand) {
			throw new ApiException(ErrorCode.BRAND_NOT_FOUND, "Brand not found");
		}

		const brandWithCount = Object.assign(brand, {
			productCount: brand.products?.length || 0,
		});

		return BrandRes.fromEntity(brandWithCount);
	}

	async createBrand(createReq: CreateBrandReq): Promise<BrandRes> {
		// Generate slug from name
		const slug = UserUtils.removeVietnameseTones(createReq.name)
			.toLowerCase()
			.replace(/[^a-z0-9]/g, "-")
			.replace(/-+/g, "-")
			.replace(/^-|-$/g, "");

		// Check if brand exists
		const existing = await this.brandRepository
			.createQueryBuilder("brand")
			.where("brand.name = :name OR brand.slug = :slug", {
				name: createReq.name,
				slug: slug,
			})
			.getOne();

		if (existing) {
			throw new ApiException(ErrorCode.BRAND_ALREADY_EXISTS, "Brand already exists");
		}

		const brandData = {
			name: createReq.name,
			slug: slug,
			description: createReq.description,
			logo: createReq.logo,
			country: createReq.country,
			isActive: createReq.isActive ?? true,
			sortOrder: createReq.sortOrder ?? 0,
		};

		const brand = this.brandRepository.create(brandData);
		const savedBrand = await this.brandRepository.save(brand);

		const brandWithCount = Object.assign(savedBrand, { productCount: 0 });
		return BrandRes.fromEntity(brandWithCount);
	}

	// update brand
	async updateBrand(id: string, updateReq: UpdateBrandReq): Promise<BrandRes> {
		const brand = await this.brandRepository
			.createQueryBuilder("brand")
			.leftJoinAndSelect("brand.products", "products")
			.where("brand.id = :id", { id })
			.getOne();

		if (!brand) {
			throw new ApiException(ErrorCode.BRAND_NOT_FOUND, "Brand not found");
		}

		// Helper function để kiểm tra giá trị có thể update
		const isValidValue = (value: any): boolean => {
			return value !== undefined && value !== null && value !== "";
		};

		let newSlug = brand.slug;
		if (isValidValue(updateReq.name) && updateReq.name !== brand.name) {
			newSlug = UserUtils.removeVietnameseTones(updateReq.name!)
				.toLowerCase()
				.replace(/[^a-z0-9]/g, "-")
				.replace(/-+/g, "-")
				.replace(/^-|-$/g, "");
		}

		// Check conflicts - chỉ check khi có giá trị mới hợp lệ
		if (isValidValue(updateReq.name) || newSlug !== brand.slug) {
			const existing = await this.brandRepository
				.createQueryBuilder("brand")
				.where("(brand.name = :name OR brand.slug = :slug) AND brand.id != :id", {
					name: isValidValue(updateReq.name) ? updateReq.name : brand.name,
					slug: newSlug,
					id,
				})
				.getOne();

			if (existing) {
				throw new ApiException(ErrorCode.BRAND_ALREADY_EXISTS, "Brand already exists");
			}
		}

		// Update fields - chỉ update khi có giá trị hợp lệ
		if (isValidValue(updateReq.name)) {
			brand.name = updateReq.name!;
		}

		if (newSlug !== brand.slug && newSlug !== "") {
			brand.slug = newSlug;
		}

		if (isValidValue(updateReq.description)) {
			brand.description = updateReq.description!;
		}

		if (isValidValue(updateReq.logo)) {
			brand.logo = updateReq.logo!;
		}

		if (isValidValue(updateReq.country)) {
			brand.country = updateReq.country!;
		}

		if (updateReq.isActive !== undefined) {
			brand.isActive = updateReq.isActive;
		}

		if (updateReq.sortOrder !== undefined && !isNaN(updateReq.sortOrder)) {
			brand.sortOrder = updateReq.sortOrder;
		}

		const savedBrand = await this.brandRepository.save(brand);
		const brandWithCount = Object.assign(savedBrand, {
			productCount: brand.products?.length || 0,
		});

		return BrandRes.fromEntity(brandWithCount);
	}

	// xoá brand theo id
	async deleteBrand(id: string): Promise<{ success: boolean; message: string }> {
		const brand = await this.brandRepository.findOne({ where: { id } });
		if (!brand) {
			throw new ApiException(ErrorCode.BRAND_NOT_FOUND, "Brand not found");
		}

		await this.brandRepository.delete(id);
		return { success: true, message: "Brand deleted successfully" };
	}
}
