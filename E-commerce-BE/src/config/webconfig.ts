import cors from "cors";

class WebConfig {
	static corsOptions = {
		origin: [
			process.env.CLIENT_URL || "http://localhost:3000",
			"http://localhost:3001",
			"http://localhost:5173",
			"http://localhost:5073",
			"http://127.0.0.1:3000",
		],
		credentials: true,
		optionsSuccessStatus: 200,
		methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
		allowedHeaders: ["Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization", "Cache-Control"],
	};

	static corsMiddleware = cors(WebConfig.corsOptions);

	static whitelist = ["/api/auth/v1/register", "/api/auth/v1/login", "/api/auth/v1/informe"];
}

export default WebConfig;
