// src/exceptions/ApiException.ts
import ErrorCode, { ErrorCodeType } from "./ErrorCode";

export class ApiException extends Error {
	public readonly errorCode: string;
	public readonly statusCode: number;

	constructor(error: ErrorCodeType, customMessage?: string) {
		super(customMessage ?? error.message);
		this.errorCode = error.code;
		this.statusCode = error.status;
		this.name = "ApiException";

		Object.setPrototypeOf(this, ApiException.prototype);

		// Giữ stack trace gốc
		if (Error.captureStackTrace) {
			Error.captureStackTrace(this, this.constructor);
		}
	}

	toJSON() {
		return {
			errorCode: this.errorCode,
			message: this.message,
			statusCode: this.statusCode,
		};
	}
}
