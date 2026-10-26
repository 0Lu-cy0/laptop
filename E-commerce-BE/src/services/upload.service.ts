import { v2 as cloudinary } from "cloudinary";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";
import { Request } from "express";
import fs from "fs";

cloudinary.config({
	cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
	api_key: process.env.CLOUDINARY_API_KEY,
	api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Kiểm tra boot-time: thiếu biến thì log rõ ràng lúc khởi động để
// lần upload đầu tiên không phải nhận 500 chung chung mới biết.
// Chỉ log, KHÔNG crash boot — app vẫn chạy, upload sẽ 500 khi gọi tới.
const missingCloudinaryVars = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter(
	(name) => !process.env[name],
);
if (missingCloudinaryVars.length > 0) {
	console.error(
		`[upload] Thiếu biến môi trường Cloudinary: ${missingCloudinaryVars.join(", ")} — upload ảnh sẽ thất bại cho tới khi cấu hình đủ.`,
	);
}

interface UploadConfig {
	folder: string;
	transformation: readonly any[];
}

const UPLOAD_CONFIGS = {
	AVATAR: {
		folder: "ecommerce/avatars",
		transformation: [
			{ width: 400, height: 400, crop: "fill", gravity: "face" },
			{ quality: "auto:good" },
			{ format: "webp" },
		],
	},
	PRODUCT: {
		folder: "ecommerce/products",
		transformation: [{ width: 1200, height: 800, crop: "limit" }, { quality: "auto:good" }, { format: "webp" }],
	},
	BANNER: {
		folder: "ecommerce/banners",
		transformation: [{ width: 1920, height: 600, crop: "fill" }, { quality: "auto:good" }, { format: "webp" }],
	},
	BRAND: {
		folder: "ecommerce/brands",
		transformation: [{ width: 800, height: 400, crop: "limit" }, { quality: "auto:good" }, { format: "webp" }],
	},
	CATEGORY: {
		folder: "ecommerce/categories",
		transformation: [{ width: 800, height: 600, crop: "limit" }, { quality: "auto:good" }, { format: "webp" }],
	},
} as const;

export class UploadService {
	private static async uploadToCloudinary(
		file: Express.Multer.File,
		config: UploadConfig,
		subFolder?: string,
	): Promise<{ url: string; publicId: string }> {
		try {
			const folder = subFolder ? `${config.folder}/${subFolder}` : config.folder;

			let result;

			if (file.buffer) {
				const base64Data = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
				result = await cloudinary.uploader.upload(base64Data, {
					folder,
					transformation: config.transformation,
				});
			} else if (file.path) {
				result = await cloudinary.uploader.upload(file.path, {
					folder,
					transformation: config.transformation,
				});

				if (fs.existsSync(file.path)) {
					fs.unlinkSync(file.path);
				}
			} else {
				throw new Error("No file buffer or path available");
			}

			return {
				url: result.secure_url,
				publicId: result.public_id,
			};
		} catch (error) {
			if (file.path && fs.existsSync(file.path)) {
				fs.unlinkSync(file.path);
			}
			// D10: chỉ ghi nguyên nhân thật vào log server; client nhận lỗi
			// chuẩn hoá, không lộ chi tiết nhà cung cấp (key/cấu hình).
			console.error("Image upload failed:", error);
			throw new ApiException(ErrorCode.UPLOAD_FAILED);
		}
	}

	static async uploadAvatar(file: Express.Multer.File, userId: string): Promise<{ url: string; publicId: string }> {
		return this.uploadToCloudinary(file, UPLOAD_CONFIGS.AVATAR, userId);
	}

	static async uploadProductImage(file: Express.Multer.File): Promise<{ url: string; publicId: string }> {
		return this.uploadToCloudinary(file, UPLOAD_CONFIGS.PRODUCT);
	}

	static async uploadImage(
		file: Express.Multer.File,
		folder: string = "products",
	): Promise<{ url: string; publicId: string }> {
		const configMap: { [key: string]: keyof typeof UPLOAD_CONFIGS } = {
			laptops: "PRODUCT",
			products: "PRODUCT",
			banners: "BANNER",
			brands: "BRAND",
			categories: "CATEGORY",
			avatars: "AVATAR",
			avatar: "AVATAR",
			users: "AVATAR",
		};

		const configKey = configMap[folder] || "PRODUCT";
		return this.uploadToCloudinary(file, UPLOAD_CONFIGS[configKey]);
	}

	static async uploadBanner(file: Express.Multer.File): Promise<{ url: string; publicId: string }> {
		return this.uploadToCloudinary(file, UPLOAD_CONFIGS.BANNER);
	}

	static async uploadMultipleImages(
		files: Express.Multer.File[],
		type: "PRODUCT" | "BANNER" | "BRAND" | "CATEGORY" = "PRODUCT",
	): Promise<{ url: string; publicId: string }[]> {
		try {
			const config = UPLOAD_CONFIGS[type];
			const uploadPromises = files.map((file) => this.uploadToCloudinary(file, config));

			return await Promise.all(uploadPromises);
		} catch (error) {
			files.forEach((file) => {
				if (file.path && fs.existsSync(file.path)) {
					fs.unlinkSync(file.path);
				}
			});
			if (error instanceof ApiException) throw error;
			console.error("Multiple image upload failed:", error);
			throw new ApiException(ErrorCode.UPLOAD_FAILED);
		}
	}

	static async uploadProductImages(files: Express.Multer.File[]): Promise<{ url: string; publicId: string }[]> {
		return this.uploadMultipleImages(files, "PRODUCT");
	}

	static async uploadBannerImages(files: Express.Multer.File[]): Promise<{ url: string; publicId: string }[]> {
		return this.uploadMultipleImages(files, "BANNER");
	}

	static async deleteImage(publicId: string): Promise<void> {
		try {
			await cloudinary.uploader.destroy(publicId);
		} catch (error) {
			throw new Error(`Image deletion failed: ${error.message}`);
		}
	}

	static async deleteMultipleImages(publicIds: string[]): Promise<void> {
		try {
			const deletePromises = publicIds.map((id) => cloudinary.uploader.destroy(id));
			await Promise.all(deletePromises);
		} catch (error) {
			throw new Error(`Multiple image deletion failed: ${error.message}`);
		}
	}
}
