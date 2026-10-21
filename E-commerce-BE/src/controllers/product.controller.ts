import { Request, Response } from "express";
import { ProductService, ProductFilters, ProductSort } from "../services/product.service";
import { UploadService } from "../services/upload.service";
import ApiResponse from "../dto/res/api.response";
import { CreateProductRequest, UpdateProductRequest } from "../dto/req/product.req";
import { ProductStatus } from "../entities/Product";

const productService = new ProductService();

export const getAllProducts = async (req: Request, res: Response) => {
	const {
		categoryId,
		brandId,
		minPrice,
		maxPrice,
		processor,
		ram,
		storage,
		graphics,
		screenSize,
		isFeatured,
		isNewArrival,
		isBestSeller,
		search,
		sortField = "createdAt",
		sortOrder = "DESC",
		page = 1,
		limit = 12,
	} = req.query;

	const filters: ProductFilters = {
		categoryId: categoryId as string,
		brandId: brandId as string,
		minPrice: minPrice ? parseFloat(minPrice as string) : undefined,
		maxPrice: maxPrice ? parseFloat(maxPrice as string) : undefined,
		processor: processor as string,
		ram: ram as string,
		storage: storage as string,
		graphics: graphics as string,
		screenSize: screenSize as string,
		isFeatured: isFeatured === "true" ? true : isFeatured === "false" ? false : undefined,
		isNewArrival: isNewArrival === "true" ? true : isNewArrival === "false" ? false : undefined,
		isBestSeller: isBestSeller === "true" ? true : isBestSeller === "false" ? false : undefined,
		search: search as string,
	};

	const sort: ProductSort = {
		field: sortField as ProductSort["field"],
		order: sortOrder as ProductSort["order"],
	};

	const result = await productService.getAllProducts(
		filters,
		sort,
		parseInt(page as string),
		parseInt(limit as string),
	);

	return res.json(ApiResponse.success(result, "Products retrieved successfully"));
};

export const getProductById = async (req: Request, res: Response) => {
	const { id } = req.params;
	const product = await productService.getProductById(id);

	return res.json(ApiResponse.success(product, "Product retrieved successfully"));
};

export const getProductBySlug = async (req: Request, res: Response) => {
	const { slug } = req.params;
	const product = await productService.getProductBySlug(slug);

	return res.json(ApiResponse.success(product, "Product retrieved successfully"));
};

export const createProduct = async (req: Request, res: Response) => {
	const createData: CreateProductRequest = req.body;

	// Validate required fields
	if (!createData.name || !createData.sku || !createData.slug || !createData.description) {
		return res.status(400).json(ApiResponse.error("name, sku, slug, và description là bắt buộc"));
	}

	if (!createData.price || createData.price <= 0) {
		return res.status(400).json(ApiResponse.error("price phải lớn hơn 0"));
	}

	if (createData.stock === undefined || createData.stock < 0) {
		return res.status(400).json(ApiResponse.error("stock phải >= 0"));
	}

	// Validate brand và category (name is sufficient, no ID required)
	if (!createData.brandName) {
		return res.status(400).json(ApiResponse.error("brandName là bắt buộc"));
	}

	if (!createData.categoryName) {
		return res.status(400).json(ApiResponse.error("categoryName là bắt buộc"));
	}

	let imageUrls: string[] = [];

	// Handle file uploads
	if (req.files && Array.isArray(req.files)) {
		const uploadResults = await UploadService.uploadMultipleImages(req.files as Express.Multer.File[], "PRODUCT");
		imageUrls = uploadResults.map((result) => result.url);
	}

	const productData: any = {
		...createData,
		images: imageUrls,
		thumbnailImage: imageUrls[0] || req.body.thumbnailImage,
	};

	// Convert status string to ProductStatus enum if provided
	if (createData.status) {
		productData.status = ProductStatus[createData.status as keyof typeof ProductStatus];
	}

	const product = await productService.createProduct(productData);

	return res.status(201).json(ApiResponse.success(product, "Product created successfully"));
};

export const updateProduct = async (req: Request, res: Response) => {
	const { id } = req.params;
	const updateData: UpdateProductRequest = req.body || {};

	// Validate brand và category nếu được cung cấp (name is sufficient, no ID required)
	if (updateData.brandName !== undefined && !updateData.brandName) {
		return res.status(400).json(ApiResponse.error("brandName không được để trống"));
	}

	if (updateData.categoryName !== undefined && !updateData.categoryName) {
		return res.status(400).json(ApiResponse.error("categoryName không được để trống"));
	}

	// Filter out empty string values and undefined values
	const filteredUpdateData = Object.entries(updateData).reduce((acc, [key, value]) => {
		if (value !== "" && value !== undefined && value !== null) {
			acc[key] = value;
		}
		return acc;
	}, {} as any);

	// Check if there's any meaningful data to update or files to upload
	const hasBodyData = Object.keys(filteredUpdateData).length > 0;
	const hasFiles = req.files && Array.isArray(req.files) && req.files.length > 0;

	// If no meaningful data and no files, just return current product without updating
	if (!hasBodyData && !hasFiles) {
		const product = await productService.getProductById(id);
		return res.json(ApiResponse.success(product, "Product retrieved successfully"));
	}

	let additionalImages: string[] = [];

	// Handle new file uploads
	if (hasFiles) {
		const uploadResults = await UploadService.uploadMultipleImages(req.files as Express.Multer.File[], "PRODUCT");
		additionalImages = uploadResults.map((result) => result.url);
	}

	// Filter out relation fields that might cause TypeORM issues
	const { images, category, brand, reviews, ...safeUpdateData } = filteredUpdateData as any;

	const finalUpdateData: any = {
		...safeUpdateData,
		...(additionalImages.length > 0 && { thumbnailImage: additionalImages[0] }),
	};

	// Convert status string to ProductStatus enum if provided
	if (filteredUpdateData.status) {
		finalUpdateData.status = ProductStatus[filteredUpdateData.status as keyof typeof ProductStatus];
	}

	// Only call updateProduct if there's actual data to update
	let product;
	if (Object.keys(finalUpdateData).length > 0) {
		product = await productService.updateProduct(id, finalUpdateData);
	} else {
		// If only images are being added, get current product
		product = await productService.getProductById(id);
	}

	// Add new images if uploaded
	if (additionalImages.length > 0) {
		await productService.addProductImages(id, additionalImages);
	}

	return res.json(ApiResponse.success(product, "Product updated successfully"));
};

export const deleteProduct = async (req: Request, res: Response) => {
	const { id } = req.params;
	const result = await productService.deleteProduct(id);

	return res.json(ApiResponse.success(result, "Product deleted successfully"));
};

export const addProductImages = async (req: Request, res: Response) => {
	const { id } = req.params;

	if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
		return res.status(400).json(ApiResponse.error("No images provided"));
	}

	const uploadResults = await UploadService.uploadMultipleImages(req.files as Express.Multer.File[], "PRODUCT");

	const imageUrls = uploadResults.map((result) => result.url);
	const images = await productService.addProductImages(id, imageUrls);

	return res.json(ApiResponse.success(images, "Images added successfully"));
};

export const removeProductImage = async (req: Request, res: Response) => {
	const { id, imageId } = req.params;
	const result = await productService.removeProductImage(id, imageId);

	return res.json(ApiResponse.success(result, "Image removed successfully"));
};

export const getFeaturedProducts = async (req: Request, res: Response) => {
	const { limit = 8 } = req.query;

	const filters: ProductFilters = { isFeatured: true };
	const sort: ProductSort = { field: "createdAt", order: "DESC" };

	const result = await productService.getAllProducts(filters, sort, 1, parseInt(limit as string));

	return res.json(ApiResponse.success(result.products, "Featured products retrieved"));
};

export const getNewArrivals = async (req: Request, res: Response) => {
	const { limit = 8 } = req.query;

	const filters: ProductFilters = { isNewArrival: true };
	const sort: ProductSort = { field: "createdAt", order: "DESC" };

	const result = await productService.getAllProducts(filters, sort, 1, parseInt(limit as string));

	return res.json(ApiResponse.success(result.products, "New arrivals retrieved"));
};

export const getBestSellers = async (req: Request, res: Response) => {
	const { limit = 8 } = req.query;

	const filters: ProductFilters = { isBestSeller: true };
	const sort: ProductSort = { field: "sold", order: "DESC" };

	const result = await productService.getAllProducts(filters, sort, 1, parseInt(limit as string));

	return res.json(ApiResponse.success(result.products, "Best sellers retrieved"));
};
