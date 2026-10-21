import { Request, Response } from "express";
import { CategoryService } from "../services/category.service";
import { UploadService } from "../services/upload.service";
import ApiResponse from "../dto/res/api.response";

const categoryService = new CategoryService();

// Helper to parse boolean-like values from form body
const parseBoolean = (val: any): boolean | undefined => {
	if (val === undefined || val === null) return undefined;
	if (typeof val === "boolean") return val;
	if (typeof val === "number") return val === 1;
	if (typeof val === "string") {
		const lowered = val.toLowerCase();
		if (lowered === "true" || lowered === "1") return true;
		if (lowered === "false" || lowered === "0") return false;
	}
	return undefined;
};

const parseNumber = (val: any): number | undefined => {
	if (val === undefined || val === null) return undefined;
	const n = Number(val);
	return Number.isNaN(n) ? undefined : n;
};

export const getAllCategories = async (req: Request, res: Response) => {
	const { isActive } = req.query;

	const categories = await categoryService.getAllCategories(
		isActive === "true" ? true : isActive === "false" ? false : undefined,
	);

	return res.json(ApiResponse.success(categories, "Categories retrieved successfully"));
};

export const getCategoryById = async (req: Request, res: Response) => {
	const { id } = req.params;
	const category = await categoryService.getCategoryById(id);

	return res.json(ApiResponse.success(category, "Category retrieved successfully"));
};

export const getCategoryBySlug = async (req: Request, res: Response) => {
	const { slug } = req.params;
	const category = await categoryService.getCategoryBySlug(slug);

	return res.json(ApiResponse.success(category, "Category retrieved successfully"));
};

export const createCategory = async (req: Request, res: Response) => {
	let imageUrl: string | undefined;

	// Handle file upload
	if (req.file) {
		const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "categories");
		imageUrl = uploadResult.url;
	}

	// Parse boolean/number fields from body to avoid inserting strings like 'true'
	const isActiveParsed = parseBoolean((req.body && req.body.isActive) || undefined);
	const sortOrderParsed = parseNumber((req.body && req.body.sortOrder) || undefined);

	const categoryData: any = {
		...req.body,
		image: imageUrl || req.body.image,
	};

	if (isActiveParsed !== undefined) categoryData.isActive = isActiveParsed;
	if (sortOrderParsed !== undefined) categoryData.sortOrder = sortOrderParsed;

	const category = await categoryService.createCategory(categoryData);

	return res.status(201).json(ApiResponse.success(category, "Category created successfully"));
};

export const updateCategory = async (req: Request, res: Response) => {
	const { id } = req.params;

	let imageUrl: string | undefined;

	// Handle file upload
	if (req.file) {
		const uploadResult = await UploadService.uploadImage(req.file as Express.Multer.File, "categories");
		imageUrl = uploadResult.url;
	}

	const isActiveParsed = parseBoolean((req.body && req.body.isActive) || undefined);
	const sortOrderParsed = parseNumber((req.body && req.body.sortOrder) || undefined);

	const updateData: any = {
		...req.body,
		...(imageUrl && { image: imageUrl }),
	};

	if (isActiveParsed !== undefined) updateData.isActive = isActiveParsed;
	if (sortOrderParsed !== undefined) updateData.sortOrder = sortOrderParsed;

	const category = await categoryService.updateCategory(id, updateData);

	return res.json(ApiResponse.success(category, "Category updated successfully"));
};

export const deleteCategory = async (req: Request, res: Response) => {
	const { id } = req.params;
	const result = await categoryService.deleteCategory(id);

	return res.json(ApiResponse.success(result, "Category deleted successfully"));
};

// Lấy danh sách categories đơn giản cho dropdown
export const getSimpleCategories = async (req: Request, res: Response) => {
	const { isActive } = req.query;
	const categories = await categoryService.getSimpleCategories(
		isActive === "true" ? true : isActive === "false" ? false : undefined,
	);
	return res.json(ApiResponse.success(categories, "Simple categories list retrieved successfully"));
};
