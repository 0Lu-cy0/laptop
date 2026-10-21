const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:3052";

interface ApiResponse<T = any> {
	success: boolean;
	message?: string;
	data?: T;
}

export const productService = {
	// Tạo sản phẩm mới
	async createProduct(formData: FormData): Promise<ApiResponse> {
		try {
			console.log("Calling API:", `${API_BASE_URL}/api/products`);

			const response = await fetch(`${API_BASE_URL}/api/products`, {
				method: "POST",
				credentials: "include",
				body: formData,
			});

			console.log("Response status:", response.status);
			console.log("Response headers:", response.headers);

			const result = await response.json();
			console.log("Response data:", result);

			if (response.ok) {
				return { success: true, data: result, message: "Tạo sản phẩm thành công" };
			} else {
				return { success: false, message: result.message || "Có lỗi xảy ra khi tạo sản phẩm" };
			}
		} catch (error: any) {
			console.error("Error creating product:", error);
			return { success: false, message: error.message || "Có lỗi xảy ra khi tạo sản phẩm" };
		}
	},

	// Cập nhật sản phẩm
	async updateProduct(id: number, formData: FormData): Promise<ApiResponse> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
				method: "PUT",
				credentials: "include",
				body: formData,
			});

			const result = await response.json();

			if (response.ok) {
				return { success: true, data: result, message: "Cập nhật sản phẩm thành công" };
			} else {
				return { success: false, message: result.message || "Có lỗi xảy ra khi cập nhật sản phẩm" };
			}
		} catch (error: any) {
			console.error("Error updating product:", error);
			return { success: false, message: error.message || "Có lỗi xảy ra khi cập nhật sản phẩm" };
		}
	},

	// Xóa sản phẩm
	async deleteProduct(id: number): Promise<ApiResponse> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
				method: "DELETE",
				credentials: "include",
			});

			if (response.ok) {
				return { success: true, message: "Xóa sản phẩm thành công" };
			} else {
				const result = await response.json();
				return { success: false, message: result.message || "Có lỗi xảy ra khi xóa sản phẩm" };
			}
		} catch (error: any) {
			console.error("Error deleting product:", error);
			return { success: false, message: error.message || "Có lỗi xảy ra khi xóa sản phẩm" };
		}
	},

	// Lấy danh sách sản phẩm
	async getProducts(page: number = 0, size: number = 10): Promise<ApiResponse> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/products?page=${page}&size=${size}`, {
				method: "GET",
				credentials: "include",
			});

			const result = await response.json();

			if (response.ok) {
				return { success: true, data: result };
			} else {
				return { success: false, message: result.message || "Có lỗi xảy ra khi lấy danh sách sản phẩm" };
			}
		} catch (error: any) {
			console.error("Error fetching products:", error);
			return { success: false, message: error.message || "Có lỗi xảy ra khi lấy danh sách sản phẩm" };
		}
	},

	// Lấy chi tiết sản phẩm
	async getProductById(id: number): Promise<ApiResponse> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
				method: "GET",
				credentials: "include",
			});

			const result = await response.json();

			if (response.ok) {
				return { success: true, data: result };
			} else {
				return { success: false, message: result.message || "Có lỗi xảy ra khi lấy chi tiết sản phẩm" };
			}
		} catch (error: any) {
			console.error("Error fetching product:", error);
			return { success: false, message: error.message || "Có lỗi xảy ra khi lấy chi tiết sản phẩm" };
		}
	},
};
