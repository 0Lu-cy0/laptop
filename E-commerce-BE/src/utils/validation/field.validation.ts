import { ApiException } from "../../exception/ApiException";
import ErrorCode from "../../exception/ErrorCode";

export class VALIDATION {
	static isRequired(value: any, fieldName: string): boolean {
		if (value === undefined || value === null || value === "") {
			throw new ApiException(ErrorCode.VALIDATION_NULL_VALUES, `${fieldName} is required`);
		}
		return true;
	}

	static isEmail(value: string): boolean {
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!emailRegex.test(value)) {
			throw new ApiException(ErrorCode.VALIDATION_Email);
		}
		return true;
	}

	static isPasswordStrong(value: string): boolean {
		const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
		if (!passwordRegex.test(value)) {
			throw new ApiException(ErrorCode.VALIDATION_PASSWORD, ErrorCode.VALIDATION_PASSWORD.message);
		}
		return true;
	}
	static isPhoneNumberValid(value: string | number): boolean {
		const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
		const asString = String(value);
		if (!phoneRegex.test(asString)) {
			throw new ApiException(ErrorCode.VALIDATION_PhoneNumber);
		}
		return true;
	}
}
