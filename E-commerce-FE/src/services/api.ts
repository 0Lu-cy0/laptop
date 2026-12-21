import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

export const API_BASE_URL = process.env.REACT_APP_API_URL ? `${process.env.REACT_APP_API_URL}/api` : "/api";

const api = axios.create({
	baseURL: API_BASE_URL,
	withCredentials: true, 
});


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

const RETURN_TO_KEY = "nckh_return_to";

const rememberReturnTo = () => {
	try {
		sessionStorage.setItem(
			RETURN_TO_KEY,
			window.location.pathname + window.location.search,
		);
	} catch {
		// sessionStorage không khả dụng (private mode...) — bỏ qua, điều hướng vẫn diễn ra
	}
};


// Trang can dang nhap: chi chuyen huong /login khi dang o cac trang nay.
// Khach chua dang nhap duyet trang cong khai (trang chu, san pham...) khong bi
// day sang /login chi vi yeu cau kiem tra ho so luc khoi dong tra 401.
const PROTECTED_PATH_PREFIXES = [
	"/admin",
	"/profile",
	"/cart",
	"/checkout",
	"/orders",
	"/order-success",
	"/order-failed",
	"/addresses",
	"/my-reviews",
	"/wishlist",
];

const isProtectedPath = (pathname: string): boolean =>
	PROTECTED_PATH_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
	);


api.interceptors.response.use(
	(response) => response,
	async (error: AxiosError) => {
		const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

		
		if (error.response?.status === 401 && !originalRequest._retry) {
			
			
			
			if (
				(error.response?.data as any)?.code === "STEPUP_REQUIRED" &&
				window.location.pathname !== "/stepup"
			) {
				rememberReturnTo();
				window.location.href = "/stepup";
				return Promise.reject(error);
			}
			
			if (
				originalRequest.url?.includes("/auth/v1/login") ||
				originalRequest.url?.includes("/auth/v1/register") ||
				originalRequest.url?.includes("/auth/v1/refresh") ||
				originalRequest.url?.includes("/auth/v1/forgot-password") ||
				originalRequest.url?.includes("/auth/v1/reset-password")
			) {
				return Promise.reject(error);
			}

			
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

			
			originalRequest._retry = true;
			isRefreshing = true;

			try {
				
				await api.post("/auth/v1/refresh");

				
				processQueue(null, "success");
				isRefreshing = false;

				
				return api(originalRequest);
			} catch (refreshError) {
				
				processQueue(refreshError, null);
				isRefreshing = false;

				
				if (isProtectedPath(window.location.pathname)) {
					console.error("Failed to refresh token, redirecting to login...");
					rememberReturnTo();
					window.location.href = "/login";
				}
				return Promise.reject(refreshError);
			}
		}

		
		if (error.response?.status === 403) {
			console.error("Permission denied");
		}

		return Promise.reject(error);
	},
);

export default api;
