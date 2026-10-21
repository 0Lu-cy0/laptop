export default class ApiResponse<T> {
	success: boolean;
	message?: string;
	errorCode?: string;
	statusCode?: number;
	data?: T;

	constructor(success: boolean, message?: string, statusCode?: number, errorCode?: string, data?: T) {
		this.success = success;
		this.message = message;
		this.errorCode = errorCode;
		this.statusCode = statusCode;
		this.data = data;
	}

	static success<T>(data?: T, message: string = "Success"): ApiResponse<T> {
		return new ApiResponse(true, message, 200, undefined, data);
	}

	static error<T>(
		message: string = "Error",
		statusCode: number = 400,
		errorCode?: string,
		data?: T,
	): ApiResponse<T> {
		return new ApiResponse(false, message, statusCode, errorCode, data);
	}
}
