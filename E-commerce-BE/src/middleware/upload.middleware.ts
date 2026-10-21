import multer from "multer";
import path from "path";

// Sử dụng memory storage thay vì disk storage
const storage = multer.memoryStorage();

// File filter for images only
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
	if (file.mimetype.startsWith("image/")) {
		cb(null, true);
	} else {
		cb(new Error("Only image files are allowed!"));
	}
};

// Multer configuration
const upload = multer({
	storage: storage,
	fileFilter: fileFilter,
	limits: {
		fileSize: 5 * 1024 * 1024, // 5MB limit
	},
});

export const uploadSingle = upload.single("image");
export const uploadFile = upload.single("file");
export const uploadLogo = upload.single("logo");
export const uploadAvatar = upload.single("avatar");
export const uploadMultiple = upload.array("images", 10);

// Helper to create multer.fields middleware for named file fields
export const uploadFields = (fields: multer.Field[]) => upload.fields(fields);

export const handleUploadError = (err: any, req: any, res: any, next: any) => {
	if (err instanceof multer.MulterError) {
		if (err.code === "LIMIT_FILE_SIZE") {
			return res.status(400).json({
				success: false,
				message: "File size too large. Maximum size is 5MB.",
			});
		}
		if (err.code === "LIMIT_FILE_COUNT") {
			return res.status(400).json({
				success: false,
				message: "Too many files. Maximum is 10 files.",
			});
		}
		if (err.code === "LIMIT_UNEXPECTED_FILE") {
			return res.status(400).json({
				success: false,
				message: `Unexpected field: ${err.field}. Expected field name.`,
			});
		}
	}

	if (err.message === "Only image files are allowed!") {
		return res.status(400).json({
			success: false,
			message: "Only image files are allowed!",
		});
	}

	next(err);
};
