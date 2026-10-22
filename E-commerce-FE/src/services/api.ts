import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = "http://localhost:3052/api";

const api = axios.create({
	baseURL: API_BASE_URL,
	withCredentials: true, // ✅ Gửi httpOnly cookies
});

// Biến để theo dõi trạng thái refresh
let isRefreshing = false;
let failedQueue: Array<{
	resolve: (value?: any) => void;
	reject: (reason?: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
	failedQueue.forEach((prom) => {
		if (error) {
			prom.reject(error);
		} else {
			prom.resolve(token);
		}
	});
	failedQueue = [];
};

// Response interceptor để xử lý refresh token tự động
api.interceptors.response.use(
	(response) => response,
	async (error: AxiosError) => {
		const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

		// Nếu lỗi 401 và chưa retry
		if (error.response?.status === 401 && !originalRequest._retry) {
			// YC4 (S9): 401 STEPUP_REQUIRED -> chuyen toi trang xac thuc lai.
			// Guard pathname !== "/stepup" chong loop redirect khi da o trang step-up.
			// Dat truoc logic refresh: token van hop le, chi phien bi gan co.
			if (
				(error.response?.data as any)?.code === "STEPUP_REQUIRED" &&
				window.location.pathname !== "/stepup"
			) {
				window.location.href = "/stepup";
				return Promise.reject(error);
			}
			// Nếu request là từ auth endpoints (login, register, refresh) thì không xử lý
			if (
				originalRequest.url?.includes("/auth/v1/login") ||
				originalRequest.url?.includes("/auth/v1/register") ||
				originalRequest.url?.includes("/auth/v1/refresh") ||
				originalRequest.url?.includes("/auth/v1/forgot-password") ||
				originalRequest.url?.includes("/auth/v1/reset-password")
			) {
				return Promise.reject(error);
			}

			// Nếu đang refresh thì đưa vào queue
			if (isRefreshing) {
				return new Promise((resolve, reject) => {
					failedQueue.push({ resolve, reject });
				})
					.then(() => {
						return api(originalRequest);
					})
					.catch((err) => {
						return Promise.reject(err);
					});
			}

			// Đánh dấu đã retry và bắt đầu refresh
			originalRequest._retry = true;
			isRefreshing = true;

			try {
				// Gọi API refresh token
				await api.post("/auth/v1/refresh");

				// Refresh thành công - xử lý queue
				processQueue(null, "success");
				isRefreshing = false;

				// Retry request ban đầu
				return api(originalRequest);
			} catch (refreshError) {
				// Refresh thất bại
				processQueue(refreshError, null);
				isRefreshing = false;

				// Chỉ redirect nếu không phải đang ở trang auth
				if (
					!window.location.pathname.includes("/login") &&
					!window.location.pathname.includes("/register")
				) {
					console.error("Failed to refresh token, redirecting to login...");
					window.location.href = "/login";
				}
				return Promise.reject(refreshError);
			}
		}

		// Xử lý các lỗi khác
		if (error.response?.status === 403) {
			console.error("Permission denied");
		}

		return Promise.reject(error);
	},
);

export default api;
