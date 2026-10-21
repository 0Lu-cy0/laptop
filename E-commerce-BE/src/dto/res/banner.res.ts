import { BannerPosition } from "../../entities/Banner";

export interface IBannerDto {
	id: string;
	title: string;
	imageUrl: string;
	isActive: boolean;
	sortOrder: number;
}

export class BannerDetailRes implements IBannerDto {
	id: string;
	title: string;
	imageUrl: string;
	isActive: boolean;
	sortOrder: number;

	constructor(partial: Partial<BannerDetailRes>) {
		Object.assign(this, partial);
	}

	static fromEntity(banner: any): BannerDetailRes {
		return new BannerDetailRes({
			id: banner.id,
			title: banner.title,
			imageUrl: banner.imageUrl,
			isActive: banner.isActive,
			sortOrder: banner.sortOrder,
		});
	}
}

export class BannerListRes {
	items: BannerDetailRes[];
	total: number;
	filters?: {
		isActive?: boolean;
	};

	constructor(partial: Partial<BannerListRes>) {
		Object.assign(this, partial);
	}

	static fromEntity(banners: any[], filters?: { isActive?: boolean }): BannerListRes {
		return new BannerListRes({
			items: banners.map((banner) => BannerDetailRes.fromEntity(banner)),
			total: banners.length,
		});
	}
}
