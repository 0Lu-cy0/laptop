import adminData from "../data/vietnam-administrative.json";

/**
 * Danh mục hành chính Việt Nam 2 cấp (tỉnh/thành → xã/phường/đặc khu),
 * cơ cấu hậu 01/07/2025. Nguồn: Tổng cục Thống kê (danhmuchanhchinh.nso.gov.vn),
 * file tĩnh sinh tại E-commerce-BE/src/data/vietnam-administrative.json
 * (bản sao giống hệt phía FE — cùng checksum trong trường _meta).
 * Dùng để kiểm chứng cặp (provinceCode, wardCode) khi lưu địa chỉ,
 * chống dữ liệu gửi lên bị sửa tay.
 */
export interface AdminWard {
	code: number;
	name: string;
}

export interface AdminProvince {
	code: number;
	name: string;
	wards: AdminWard[];
}

const provinces: AdminProvince[] = (adminData as unknown as { provinces: AdminProvince[] }).provinces;

const provinceByCode = new Map<number, AdminProvince>(provinces.map((p) => [p.code, p]));

export function findProvince(code: number): AdminProvince | undefined {
	return provinceByCode.get(code);
}

export function findWard(provinceCode: number, wardCode: number): AdminWard | undefined {
	const province = provinceByCode.get(provinceCode);
	if (!province) return undefined;
	return province.wards.find((w) => w.code === wardCode);
}
