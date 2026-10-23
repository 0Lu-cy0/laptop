import rawData from "./vietnam-administrative.json";

/**
 * Danh mục hành chính Việt Nam 2 cấp (tỉnh/thành → xã/phường/đặc khu),
 * cơ cấu hậu 01/07/2025 (34 tỉnh/thành, 3.321 đơn vị cấp xã).
 * Nguồn: Tổng cục Thống kê (National Statistics Office) —
 * danhmuchanhchinh.nso.gov.vn. File tĩnh vietnam-administrative.json
 * được sinh từ cùng nguồn (bản sao phía BE giống hệt, cùng checksum
 * trong trường _meta của file) — xem báo cáo cụm sửa G1.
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

export const provinces: AdminProvince[] = (rawData as unknown as { provinces: AdminProvince[] })
	.provinces;

export function findProvince(code: number): AdminProvince | undefined {
	return provinces.find((p) => p.code === code);
}

export function findWard(provinceCode: number, wardCode: number): AdminWard | undefined {
	return findProvince(provinceCode)?.wards.find((w) => w.code === wardCode);
}
