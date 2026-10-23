export interface ErrorCodeType {
	code: string;
	message: string;
	status: number;
}

const ErrorCode = {
	BAD_REQUEST: { code: "BAD_REQUEST", status: 400, message: "Bad Request" },
	UNAUTHORIZED: { code: "UNAUTHORIZED", status: 401, message: "Unauthorized" },
	FORBIDDEN: { code: "FORBIDDEN", status: 403, message: "Forbidden" },
	NOT_FOUND: { code: "NOT_FOUND", status: 404, message: "Resource Not Found" },
	INTERNAL_ERROR: { code: "INTERNAL_ERROR", status: 500, message: "Internal Server Error" },
	VALIDATION_NULL_VALUES: { code: "VALIDATION_ERROR", status: 422, message: "Please fill in all required fields" },
	VALIDATION_Email: { code: "EMAIL_INVALID", status: 422, message: "Invalid email format" },
	VALIDATION_PASSWORD: {
		code: "PASSWORD_WEAK",
		status: 422,
		message: "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number",
	},
	VALIDATION_PhoneNumber: {
		code: "PHONE_NUMBER_INVALID",
		status: 422,
		message: "Phone number must be a valid Vietnamese phone number (10 digits, starting with 03, 05, 07, 08, or 09)",
	},
	PHONE_ALREADY_EXISTS: { code: "PHONE_NUMBER_ALREADY_EXISTS", status: 409, message: "Phone number already exists" },
	UPLOAD_FAILED: { code: "UPLOAD_FAILED", status: 500, message: "Image upload failed. Please try again later." },
	PRODUCT_NOT_FOUND: { code: "PRODUCT_NOT_FOUND", status: 404, message: "Product not found" },
	CATEGORY_NOT_FOUND: { code: "CATEGORY_NOT_FOUND", status: 404, message: "Category not found" },
	BRAND_NOT_FOUND: { code: "BRAND_NOT_FOUND", status: 404, message: "Brand not found" },
	PRODUCT_ALREADY_EXISTS: { code: "PRODUCT_ALREADY_EXISTS", status: 409, message: "Product already exists" },
	CATEGORY_ALREADY_EXISTS: {
		code: "CATEGORY_ALREADY_EXISTS",
		status: 409,
		message: "Category with this name or slug already existsCategory already exists",
	},
	CATEGORY_HAS_PRODUCTS: {
		code: "CATEGORY_HAS_PRODUCTS",
		status: 400,
		message: "Cannot delete category with associated products",
	},
	BRAND_ALREADY_EXISTS: { code: "BRAND_ALREADY_EXISTS", status: 409, message: "Brand already exists" },
	BRAND_HAS_PRODUCTS: {
		code: "BRAND_HAS_PRODUCTS",
		status: 400,
		message: "Cannot delete brand with associated products",
	},
	PRODUCT_HAS_RELATIONS: {
		code: "PRODUCT_HAS_RELATIONS",
		status: 409,
		message: "Cannot delete product with related data",
	},
	INSUFFICIENT_STOCK: { code: "INSUFFICIENT_STOCK", status: 400, message: "Not enough stock available" },
	CART_ITEM_NOT_FOUND: { code: "CART_ITEM_NOT_FOUND", status: 404, message: "Cart item not found" },
	CART_EMPTY: { code: "CART_EMPTY", status: 400, message: "Cart is empty" },
	ORDER_NOT_FOUND: { code: "ORDER_NOT_FOUND", status: 404, message: "Order not found" },
	ORDER_CANNOT_CANCEL: { code: "ORDER_CANNOT_CANCEL", status: 400, message: "Order cannot be cancelled" },
	INVALID_SIGNATURE: { code: "INVALID_SIGNATURE", status: 400, message: "Invalid signature" },
	PAYMENT_ERROR: { code: "PAYMENT_ERROR", status: 500, message: "Payment error" },
	IMAGE_NOT_FOUND: { code: "IMAGE_NOT_FOUND", status: 404, message: "Image not found" },
	AdminActionNotAllowedException: {
		code: "ADMIN_ACTION_NOT_ALLOWED",
		status: 403,
		message: "Admin users are not allowed to perform this action",
	},
	BANNER_NOT_FOUND: { code: "BANNER_NOT_FOUND", status: 404, message: "Banner not found" },
	BANNER_ALREADY_EXISTS: { code: "BANNER_ALREADY_EXISTS", status: 409, message: "Banner already exists" },
	COUPON_NOT_FOUND: { code: "COUPON_NOT_FOUND", status: 404, message: "Coupon not found" },
	COUPON_CODE_ALREADY_EXISTS: {
		code: "COUPON_CODE_ALREADY_EXISTS",
		status: 409,
		message: "Coupon code already exists",
	},
	INVALID_DATE_RANGE: { code: "INVALID_DATE_RANGE", status: 400, message: "End date must be after start date" },
	COUPON_CANNOT_DELETE_USED: {
		code: "COUPON_CANNOT_DELETE_USED",
		status: 400,
		message: "Cannot delete coupon that has been used",
	},
	COUPON_USAGE_LIMIT_EXCEEDED: {
		code: "COUPON_USAGE_LIMIT_EXCEEDED",
		status: 400,
		message: "Coupon usage limit exceeded",
	},
} as const;

export default ErrorCode;
