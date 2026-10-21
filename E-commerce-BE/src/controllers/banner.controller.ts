import { Request, Response } from "express";
import { BannerService } from "../services/banner.service";
import { CreateBannerReq, UpdateBannerReq } from "../dto/req/banner.req";
import { UploadService } from "../services/upload.service";
import ApiResponse from "../dto/res/api.response";

class BannerController {
	getAllBanners = async (req: Request, res: Response) => {
		const { isActive } = req.query;

		const filters = {
			isActive: isActive === "true" ? true : isActive === "false" ? false : undefined,
		};

		const result = await BannerService.getAll(filters);
		return res.json(ApiResponse.success(result, "Banners retrieved successfully"));
	};

	getBannerById = async (req: Request, res: Response) => {
		const { id } = req.params;
		const banner = await BannerService.getById(id);
		return res.json(ApiResponse.success(banner, "Banner retrieved successfully"));
	};

	createBanner = async (req: Request, res: Response) => {
		// File upload là bắt buộc
		if (!req.file) {
			return res.status(400).json(ApiResponse.error("Image file is required"));
		}

		const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "banners");

		const createReq = new CreateBannerReq({
			title: req.body.title,
			sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder) : 0,
			isActive: req.body.isActive !== undefined ? req.body.isActive === "true" : true,
		});

		const banner = await BannerService.create(createReq, uploadResult.url);
		return res.status(201).json(ApiResponse.success(banner, "Banner created successfully"));
	};

	updateBanner = async (req: Request, res: Response) => {
		const { id } = req.params;
		let imageUrl: string | undefined;

		if (req.file) {
			const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "banners");
			imageUrl = uploadResult.url;
		}

		const updateReq = new UpdateBannerReq({
			title: req.body.title,
			sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder) : undefined,
			isActive: req.body.isActive !== undefined ? req.body.isActive === "true" : undefined,
		});

		const banner = await BannerService.update(id, updateReq, imageUrl);
		return res.json(ApiResponse.success(banner, "Banner updated successfully"));
	};

	deleteBanner = async (req: Request, res: Response) => {
		const { id } = req.params;
		const result = await BannerService.delete(id);
		return res.json(ApiResponse.success(result, "Banner deleted successfully"));
	};
}

export const bannerController = new BannerController();
