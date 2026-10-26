import { Repository } from "typeorm";
import AppDataSource from "../config/database";
import { Wishlist } from "../entities/Wishlist";
import { Product } from "../entities/Product";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

export class WishlistService {
	private wishlistRepository: Repository<Wishlist>;
	private productRepository: Repository<Product>;

	constructor() {
		this.wishlistRepository = AppDataSource.getRepository(Wishlist);
		this.productRepository = AppDataSource.getRepository(Product);
	}

	async getWishlist(userId: string) {
		const items = await this.wishlistRepository.find({
			where: { userId },
			relations: ["product", "product.brand", "product.category"],
			order: { createdAt: "DESC" },
		});

		return this.formatWishlist(items);
	}

	async addItem(userId: string, productId: string) {
		if (!userId) {
			throw new ApiException(ErrorCode.BAD_REQUEST, "User ID is required");
		}

		const product = await this.productRepository.findOne({
			where: { id: productId },
		});

		if (!product) {
			throw new ApiException(ErrorCode.PRODUCT_NOT_FOUND, "Product not found");
		}

		let item = await this.wishlistRepository.findOne({
			where: { userId, productId },
			relations: ["product", "product.brand", "product.category"],
		});

		if (!item) {
			const newItem = new Wishlist();
			newItem.userId = userId;
			newItem.productId = productId;

			try {
				await this.wishlistRepository.save(newItem);
			} catch (error) {}

			item = await this.wishlistRepository.findOne({
				where: { userId, productId },
				relations: ["product", "product.brand", "product.category"],
			});
		}

		return this.formatItem(item!);
	}

	async removeItem(userId: string, productId: string) {
		const item = await this.wishlistRepository.findOne({
			where: { userId, productId },
		});

		if (!item) {
			throw new ApiException(ErrorCode.NOT_FOUND, "Product not in wishlist");
		}

		await this.wishlistRepository.remove(item);

		return this.getWishlist(userId);
	}

	private formatWishlist(items: Wishlist[]) {
		return {
			items: items.map((item) => this.formatItem(item)),
			count: items.length,
		};
	}

	private formatItem(item: Wishlist) {
		return {
			id: item.id,
			productId: item.productId,
			createdAt: item.createdAt,
			product: {
				id: item.product.id,
				name: item.product.name,
				sku: item.product.sku,
				slug: item.product.slug,
				price: item.product.price,
				discountPrice: item.product.discountPrice,
				thumbnailImage: item.product.thumbnailImage,
				stock: item.product.stock,
				rating: item.product.rating,
				reviewCount: item.product.reviewCount,
				brand: {
					id: item.product.brand.id,
					name: item.product.brand.name,
				},
				category: {
					id: item.product.category.id,
					name: item.product.category.name,
				},
			},
		};
	}
}
