// src/exceptions/GlobalExceptionHandler.ts
import { Request, Response, NextFunction } from "express";
import { ApiException } from "./ApiException";
import ErrorCode from "./ErrorCode";

function GlobalExceptionHandler(err: any, req: Request, res: Response, next: NextFunction): Response {
	console.error(err); // log ra console để debug

	if (err instanceof ApiException) {
		return res.status(err.statusCode).json({
			success: false,
			...err.toJSON(),
		});
	}

	// Lỗi thường có gắn status/statusCode (ví dụ middleware 404 trong app.ts
	// gắn .status = 404 lên Error thường): tôn trọng mã trạng thái đó thay vì
	// ép thành 500. Lỗi 500 thật vẫn giữ nguyên nhánh mặc định bên dưới.
	const rawStatus = err?.status ?? err?.statusCode;
	const status = Number(rawStatus);
	if (Number.isInteger(status) && status >= 400 && status <= 599 && status !== 500) {
		const errorCodeByStatus: Record<number, string> = {
			400: ErrorCode.BAD_REQUEST.code,
			401: ErrorCode.UNAUTHORIZED.code,
			403: ErrorCode.FORBIDDEN.code,
			404: ErrorCode.NOT_FOUND.code,
		};
		return res.status(status).json({
			success: false,
			errorCode: errorCodeByStatus[status] ?? (status < 500 ? "HTTP_ERROR" : ErrorCode.INTERNAL_ERROR.code),
			message: err?.message || ErrorCode.INTERNAL_ERROR.message,
			statusCode: status,
		});
	}

	// Lỗi không xác định
	return res.status(500).json({
		success: false,
		errorCode: ErrorCode.INTERNAL_ERROR.code,
		message: ErrorCode.INTERNAL_ERROR.message,
		statusCode: ErrorCode.INTERNAL_ERROR.status,
	});
}

export default GlobalExceptionHandler;
