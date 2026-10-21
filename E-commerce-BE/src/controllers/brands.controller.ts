import { Request, Response } from "express";
import { BrandService } from "../services/brand.service";
import { CreateBrandReq, UpdateBrandReq, BrandQueryReq } from "../dto/req/brand.req";
import { UploadService } from "../services/upload.service";
import ApiResponse from "../dto/res/api.response";

class BrandController {
	private brandService = new BrandService();

	getAllBrands = async (req: Request, res: Response) => {
		const { isActive, search, page, limit } = req.query;

		const query = new BrandQueryReq({
			isActive: isActive === "true" ? true : isActive === "false" ? false : undefined,
			search: search as string,
			page: page ? parseInt(page as string) : 1,
			limit: limit ? parseInt(limit as string) : 10,
		});

		const result = await this.brandService.getAllBrands(query);
		return res.json(ApiResponse.success(result.toApiFormat(), "Brands retrieved successfully"));
	};

	getBrandById = async (req: Request, res: Response) => {
		const { id } = req.params;
		const brand = await this.brandService.getBrandById(id);
		return res.json(ApiResponse.success(brand.toApiFormat(), "Brand retrieved successfully"));
	};

	getBrandBySlug = async (req: Request, res: Response) => {
		const { slug } = req.params;
		const brand = await this.brandService.getBrandBySlug(slug);
		return res.json(ApiResponse.success(brand.toApiFormat(), "Brand retrieved successfully"));
	};

	createBrand = async (req: Request, res: Response) => {
		let logoUrl: string | undefined;

		if (req.file) {
			const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "brands");
			logoUrl = uploadResult.url;
		}

		const createReq = new CreateBrandReq({
			name: req.body.name,
			description: req.body.description,
			logo: logoUrl || req.body.logo,
			country: req.body.country,
			isActive: req.body.isActive !== undefined ? req.body.isActive === "true" : true,
			sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder) : 0,
		});

		const brand = await this.brandService.createBrand(createReq);
		return res.status(201).json(ApiResponse.success(brand.toApiFormat(), "Brand created successfully"));
	};

	updateBrand = async (req: Request, res: Response) => {
		const { id } = req.params;
		let logoUrl: string | undefined;

		if (req.file) {
			const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "brands");
			logoUrl = uploadResult.url;
		}

		const updateReq = new UpdateBrandReq({
			name: req.body.name,
			description: req.body.description,
			logo: logoUrl || req.body.logo,
			country: req.body.country,
			isActive: req.body.isActive !== undefined ? req.body.isActive === "true" : undefined,
			sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder) : undefined,
		});

		const brand = await this.brandService.updateBrand(id, updateReq);
		return res.json(ApiResponse.success(brand.toApiFormat(), "Brand updated successfully"));
	};

	deleteBrand = async (req: Request, res: Response) => {
		const { id } = req.params;
		const result = await this.brandService.deleteBrand(id);
		return res.json(ApiResponse.success(result, "Brand deleted successfully"));
	};

	// Lấy danh sách brands đơn giản cho dropdown
	getSimpleBrands = async (req: Request, res: Response) => {
		const { isActive } = req.query;
		const brands = await this.brandService.getSimpleBrands(
			isActive === "true" ? true : isActive === "false" ? false : undefined,
		);
		return res.json(ApiResponse.success(brands, "Simple brands list retrieved successfully"));
	};
}

export const brandController = new BrandController();
