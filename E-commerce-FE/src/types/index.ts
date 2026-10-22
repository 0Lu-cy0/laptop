export interface User {
	userName: string;
	email: string;
	phoneNumber: string;
	fullName: string;
	avatar: string | null;
	gender: string | null;
	dateOfBirth: string | null;
}

export interface Banner {
	id: string;
	title: string;
	imageUrl: string;
	isActive: boolean;
	sortOrder: number;
}

export interface AuthUser extends User {
	id: string;
	role: string;
	accountStatus: string;
	createdAt: string;
	updatedAt: string;
}

export interface LoginRequest {
	email: string;
	password: string;
}

export interface RegisterRequest {
	firstName: string;
	lastName: string;
	email: string;
	phoneNumber: string;
	password: string;
}

export interface AuthResponse {
	success: boolean;
	message: string;
	statusCode: number;
	data: {
		userName: string;
		email: string;
		phoneNumber: string;
		fullName: string;
		address: string | null;
		city: string | null;
		dateOfBirth: string | null;
		gender: string | null;
		avatar: string | null;
		avatarHistory: string | null;
		id: string;
		createdAt: string;
		updatedAt: string;
		accountStatus: string;
		role: string;
	};
}

// Ảnh của sản phẩm trong detail response (entity ProductImage từ BE)
export interface ProductImage {
	id: string;
	imageUrl: string;
	altText?: string | null;
	isPrimary: boolean;
	sortOrder: number;
	imageType?: string | null; // "main" | "detail"
	productId: string;
	createdAt: string;
	updatedAt: string;
}

export interface Product {
	id: string;
	name: string;
	sku: string;
	slug: string;
	description?: string;
	price: string;
	discountPrice: string | null;
	thumbnailImage: string | null;
	rating: string;
	reviewCount: number;
	stock: number;
	sold: number;
	isFeatured?: boolean;
	isNewArrival?: boolean;
	isBestSeller?: boolean;
	category: {
		id: string;
		name: string;
		slug: string;
	};
	brand: {
		id: string;
		name: string;
		slug: string;
		logo: string | null;
	};
	// Cột typed của detail response GET /api/products/:id — chỉ detail có, list không trả
	processor?: string | null;
	ram?: string | null;
	storage?: string | null;
	graphics?: string | null;
	screenSize?: string | null;
	refreshRate?: string | null;
	operatingSystem?: string | null;
	color?: string | null;
	weight?: number | string | null; // decimal — JSON thực tế là chuỗi, xử lý phòng thủ
	status?: string; // "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK"
	images?: ProductImage[];
	createdAt: string;
}

// Keep Laptop interface for backward compatibility
export interface Laptop extends Product {}

export interface CartItem {
	id: string;
	laptop: Laptop;
	quantity: number;
}

export interface Order {
	id: string;
	orderNumber: string;
	status: "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
	paymentMethod: "COD" | "MOMO" | "BANK" | "CREDIT_CARD";
	paymentStatus: "pending" | "completed" | "failed" | "refunded" | "cancelled";
	paymentTransactionId?: string;
	subtotalAmount: number;
	shippingFee: number;
	taxAmount: number;
	discountAmount: number;
	totalAmount: number;
	totalItems: number;
	shippingAddress: string;
	shippingWard: string;
	shippingDistrict: string;
	shippingCity: string;
	shippingPhone: string;
	customerName: string;
	customerEmail?: string;
	notes?: string;
	adminNotes?: string;
	trackingNumber?: string;
	shippingProvider?: string;
	confirmedAt?: string;
	shippedAt?: string;
	deliveredAt?: string;
	cancelledAt?: string;
	emailSent: boolean;
	emailSentAt?: string;
	items: OrderItem[];
	createdAt: string;
	updatedAt: string;
	// Legacy fields for backward compatibility
	userId?: string;
	total?: number;
}

export interface OrderItem {
	id: string;
	quantity: number;
	price: number;
	totalPrice: number;
	productName: string;
	productSku: string;
	productImage?: string;
	productSpecs?: {
		processor?: string;
		ram?: string;
		storage?: string;
		graphics?: string;
		screenSize?: string;
		resolution?: string;
	};
	product?: {
		id: string;
		name: string;
		slug: string;
		thumbnailImage?: string;
	};
}

export interface Address {
	_id: string;
	fullName: string;
	phoneNumber: string;
	province: string;
	district: string;
	ward: string;
	street: string;
	postalCode?: string;
	notes?: string;
	isDefault: boolean;
	type: string;
	createdAt: string;
	updatedAt: string;
}

export interface Category {
	id: string;
	name: string;
	slug: string;
	description?: string;
}

export interface Brand {
	id: string;
	name: string;
	logo?: string;
}

export interface Review {
	id: string;
	userId: string;
	userName: string;
	laptopId: string;
	rating: number;
	comment: string;
	createdAt: string;
}

export interface ErrorResponse {
	success: false;
	errorCode: string;
	message: string;
	statusCode: number;
}
