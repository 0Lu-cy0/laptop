import { Repository } from "typeorm";
import AppDataSource from "../config/database";
import { Category } from "../entities/Category";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export class CategoryService {
	private categoryRepository: Repository<Category>;

	constructor() {
		this.categoryRepository = AppDataSource.getRepository(Category);
	}

	async getAllCategories(isActive?: boolean) {
		const queryBuilder = this.categoryRepository
			.createQueryBuilder("category")
			.leftJoinAndSelect("category.products", "products")
			.orderBy("category.sortOrder", "ASC")
			.addOrderBy("category.name", "ASC");

		if (isActive !== undefined) {
			queryBuilder.where("category.isActive = :isActive", { isActive });
		}

		const categories = await queryBuilder.getMany();

		return categories.map((category) => ({
			...category,
			productCount: category.products?.length || 0,
		}));
	}

	// Lấy danh sách categories đơn giản cho dropdown (chỉ id và name)
	async getSimpleCategories(isActive?: boolean): Promise<Array<{ id: string; name: string }>> {
		const queryBuilder = this.categoryRepository
			.createQueryBuilder("category")
			.select(["category.id", "category.name"])
			.orderBy("category.sortOrder", "ASC")
			.addOrderBy("category.name", "ASC");

		if (isActive !== undefined) {
			queryBuilder.where("category.isActive = :isActive", { isActive });
		}

		const categories = await queryBuilder.getMany();

		return categories.map((category) => ({
			id: category.id,
			name: category.name,
		}));
	}

	async getCategoryById(id: string) {
		const category = await this.categoryRepository
			.createQueryBuilder("category")
			.leftJoinAndSelect("category.products", "products")
			.where("category.id = :id", { id })
			.getOne();

		if (!category) {
			throw new ApiException(ErrorCode.CATEGORY_NOT_FOUND, "Category not found");
		}

		return {
			...category,
			productCount: category.products?.length || 0,
		};
	}

	async getCategoryBySlug(slug: string) {
		const category = await this.categoryRepository
			.createQueryBuilder("category")
			.leftJoinAndSelect("category.products", "products")
			.where("category.slug = :slug AND category.isActive = true", { slug })
			.getOne();

		if (!category) {
			throw new ApiException(ErrorCode.CATEGORY_NOT_FOUND, "Category not found");
		}

		return category;
	}

	async createCategory(data: {
		name: string;
		slug: string;
		description?: string;
		image?: string;
		sortOrder?: number;
	}) {
		// Check if category with same name or slug exists
		const existing = await this.categoryRepository
			.createQueryBuilder("category")
			.where("category.name = :name OR category.slug = :slug", {
				name: data.name,
				slug: data.slug,
			})
			.getOne();

		if (existing) {
			throw new ApiException(ErrorCode.CATEGORY_ALREADY_EXISTS);
		}

		const category = this.categoryRepository.create(data);
		return await this.categoryRepository.save(category);
	}

	async updateCategory(
		id: string,
		data: Partial<{
			name: string;
			slug: string;
			description: string;
			image: string;
			sortOrder: number;
			isActive: boolean;
		}>,
	) {
		const category = await this.getCategoryById(id);

		// Check if updating name/slug conflicts with existing
		if (data.name || data.slug) {
			const existing = await this.categoryRepository
				.createQueryBuilder("category")
				.where("(category.name = :name OR category.slug = :slug) AND category.id != :id", {
					name: data.name || category.name,
					slug: data.slug || category.slug,
					id,
				})
				.getOne();

			if (existing) {
				throw new ApiException(
					ErrorCode.CATEGORY_ALREADY_EXISTS,
					"Category with this name or slug already exists",
				);
			}
		}

		Object.assign(category, data);
		return await this.categoryRepository.save(category);
	}

	async deleteCategory(id: string) {
		const category = await this.getCategoryById(id);

		// Check if category has products
		const productCount = await this.categoryRepository
			.createQueryBuilder("category")
			.leftJoin("category.products", "products")
			.where("category.id = :id", { id })
			.getCount();

		if (productCount > 0) {
			throw new ApiException(
				ErrorCode.CATEGORY_HAS_PRODUCTS,
				"Cannot delete category with associated products",
			);
		}

		await this.categoryRepository.delete(id);
		return { message: "Category deleted successfully" };
	}
}
