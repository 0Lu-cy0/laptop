import AppDataSource from "../config/database";
import { Banner } from "../entities/Banner";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { CreateBannerReq, UpdateBannerReq } from "../dto/req/banner.req";
import { BannerDetailRes, BannerListRes } from "../dto/res/banner.res";

class BannerServiceImpl {
	private repo = AppDataSource.getRepository(Banner);

	async getAll(filters: { isActive?: boolean } = {}): Promise<BannerListRes> {
		const qb = this.repo.createQueryBuilder("banner");
		if (typeof filters.isActive === "boolean")
			qb.andWhere("banner.isActive = :isActive", { isActive: filters.isActive });
		qb.orderBy("banner.sortOrder", "ASC");
		const banners = await qb.getMany();
		return BannerListRes.fromEntity(banners, filters);
	}

	async getById(id: string): Promise<BannerDetailRes> {
		const banner = await this.repo.findOneBy({ id });
		if (!banner) throw new ApiException(ErrorCode.BANNER_NOT_FOUND, "Banner not found");
		return BannerDetailRes.fromEntity(banner);
	}

	async create(createReq: CreateBannerReq, imageUrl: string): Promise<BannerDetailRes> {
		const existingBanner = await this.repo.findOne({
			where: { title: createReq.title },
		});

		if (existingBanner) {
			throw new ApiException(ErrorCode.BANNER_ALREADY_EXISTS, "Banner with this title already exists");
		}

		const bannerData = {
			title: createReq.title,
			imageUrl: imageUrl,
			sortOrder: createReq.sortOrder ?? 0,
			isActive: createReq.isActive ?? true,
		};

		const banner = this.repo.create(bannerData);
		const savedBanner = await this.repo.save(banner);
		return BannerDetailRes.fromEntity(savedBanner);
	}

	async update(id: string, updateReq: UpdateBannerReq, imageUrl?: string): Promise<BannerDetailRes> {
		const banner = await this.repo.findOneBy({ id });
		if (!banner) throw new ApiException(ErrorCode.BANNER_NOT_FOUND, "Banner not found");

		const isValidValue = (value: any): boolean => {
			return value !== undefined && value !== null && value !== "";
		};

		if (isValidValue(updateReq.title)) {
			const existingBanner = await this.repo.findOne({
				where: { title: updateReq.title! },
			});

			if (existingBanner && existingBanner.id !== id) {
				throw new ApiException(ErrorCode.BANNER_ALREADY_EXISTS, "Banner with this title already exists");
			}

			banner.title = updateReq.title!;
		}

		if (imageUrl !== undefined && imageUrl !== "") {
			banner.imageUrl = imageUrl;
		}

		if (updateReq.sortOrder !== undefined && !isNaN(updateReq.sortOrder)) {
			banner.sortOrder = updateReq.sortOrder;
		}

		if (updateReq.isActive !== undefined) {
			banner.isActive = updateReq.isActive;
		}

		const savedBanner = await this.repo.save(banner);
		return BannerDetailRes.fromEntity(savedBanner);
	}

	async delete(id: string): Promise<{ success: boolean; message: string }> {
		const banner = await this.repo.findOneBy({ id });
		if (!banner) throw new ApiException(ErrorCode.BANNER_NOT_FOUND, "Banner not found");
		await this.repo.remove(banner);
		return { success: true, message: "Banner deleted successfully" };
	}
}

export const BannerService = new BannerServiceImpl();
