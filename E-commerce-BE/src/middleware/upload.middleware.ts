import multer from "multer";
import ErrorCode from "../exception/ErrorCode";
import path from "path";

const storage = multer.memoryStorage();

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
	if (file.mimetype.startsWith("image/")) {
		cb(null, true);
	} else {
		cb(new Error("Only image files are allowed!"));
	}
};

const upload = multer({
	storage: storage,
	fileFilter: fileFilter,
	limits: {
		fileSize: 5 * 1024 * 1024,
	},
});

export const uploadSingle = upload.single("image");
export const uploadFile = upload.single("file");
export const uploadLogo = upload.single("logo");
export const uploadAvatar = upload.single("avatar");
export const uploadMultiple = upload.array("images", 10);

export const uploadFields = (fields: multer.Field[]) => upload.fields(fields);

export const handleUploadError = (err: any, req: any, res: any, next: any) => {
	if (err instanceof multer.MulterError) {
		if (err.code === "LIMIT_FILE_SIZE") {
			return res.status(400).json({
				success: false,
				errorCode: ErrorCode.BAD_REQUEST.code,
				message: "File size too large. Maximum size is 5MB.",
				statusCode: 400,
			});
		}
		if (err.code === "LIMIT_FILE_COUNT") {
			return res.status(400).json({
				success: false,
				errorCode: ErrorCode.BAD_REQUEST.code,
				message: "Too many files. Maximum is 10 files.",
				statusCode: 400,
			});
		}
		if (err.code === "LIMIT_UNEXPECTED_FILE") {
			return res.status(400).json({
				success: false,
				errorCode: ErrorCode.BAD_REQUEST.code,
				message: `Unexpected field: ${err.field}. Expected field name.`,
				statusCode: 400,
			});
		}
	}

	if (err.message === "Only image files are allowed!") {
		return res.status(400).json({
			success: false,
			errorCode: ErrorCode.BAD_REQUEST.code,
			message: "Only image files are allowed!",
			statusCode: 400,
		});
	}

	next(err);
};
