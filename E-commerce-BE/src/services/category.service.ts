import { Repository } from "typeorm";
import AppDataSource from "../config/database";
import { Category } from "../entities/Category";
import { Product } from "../entities/Product";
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

		// Đếm sản phẩm thật thuộc danh mục. KHÔNG dùng QueryBuilder có
		// leftJoin("category.products") + getCount(): phép join luôn sinh ít nhất
		// 1 dòng (dòng danh mục với product = NULL) nên danh mục trống cũng bị
		// đếm là 1 và mọi lần xoá đều bị chặn oan (lỗi A1).
		const productCount = await AppDataSource.getRepository(Product).count({
			where: { categoryId: id },
		});

		if (productCount > 0) {
			throw new ApiException(
				ErrorCode.CATEGORY_HAS_PRODUCTS,
				`Cannot delete category with associated products (${productCount} product(s) still belong to this category)`,
			);
		}

		await this.categoryRepository.delete(id);
		return { message: "Category deleted successfully" };
	}
}
