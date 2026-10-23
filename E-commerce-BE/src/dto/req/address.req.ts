export class CreateAddressReq {
	fullName: string;
	phoneNumber: string;
	street: string;
	ward: string;
	// district: không còn dùng ở form người dùng (cơ cấu 2 cấp hậu 2025);
	// giữ optional để tương thích payload cũ.
	district?: string;
	province?: string;
	// Mã hành chính theo danh mục TCTK: khi gửi kèm, BE kiểm chứng
	// wardCode thuộc provinceCode và lấy tên chuẩn từ danh mục.
	provinceCode?: number;
	wardCode?: number;
	city?: string;
	postalCode?: string;
	isDefault?: boolean;
	type?: "HOME" | "OFFICE" | "OTHER";
	notes?: string;
}

export class UpdateAddressReq {
	fullName?: string;
	phoneNumber?: string;
	street?: string;
	ward?: string;
	district?: string;
	province?: string;
	city?: string;
	provinceCode?: number;
	wardCode?: number;
	postalCode?: string;
	isDefault?: boolean;
	type?: "HOME" | "OFFICE" | "OTHER";
	notes?: string;
}
