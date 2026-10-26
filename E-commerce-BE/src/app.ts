import express, { Request, Response, NextFunction, Application } from "express";
import path from "path";
import fs from "fs";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import helmet from "helmet";
import compression from "compression";
import routes from "./routes";
import GlobalExceptionHandler from "./exception/GlobalExceptionHandler";
import WebConfig from "./config/webconfig";
import { setupSwagger } from "./config/swagger";
import { requestLogger } from "./middleware/requestLogger";
import { cascadeScoring } from "./middleware/cascadeScoring";
import securityRoutes from "./routes/security.routes";
import { authMiddleware } from "./middleware/auth.middleware";
import { adminMiddleware } from "./middleware/admin.middleware";

const app: Application = express();

const FE_BUILD_DIR = (() => {
	const candidates = [
		process.env.FE_BUILD_DIR ? path.resolve(process.env.FE_BUILD_DIR) : null,
		path.resolve(__dirname, "../../E-commerce-FE/build"),
		path.resolve(__dirname, "../../../E-commerce-FE/build"),
	].filter((dir): dir is string => Boolean(dir));
	return candidates.find((dir) => fs.existsSync(path.join(dir, "index.html")));
})();

app.use(morgan("dev"));
app.use(
	helmet({
		contentSecurityPolicy: {
			// G2 (list A): nới tối thiểu cho bản đồ OpenStreetMap — các directive
			// khác giữ nguyên defaults của helmet (useDefaults=true): chỉ 2 directive
			// dưới đây ghi đè default của chính nó; connect-src trước đây không có
			// trong defaults nên fallback về default-src 'self', nay khai báo tường
			// minh 'self' + Nominatim để API cùng origin vẫn chạy.
			directives: {
				"img-src": ["'self'", "data:", "https://*.tile.openstreetmap.org"],
				"connect-src": ["'self'", "https://nominatim.openstreetmap.org"],
			},
		},
	}),
);
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(WebConfig.corsMiddleware);

app.use(cookieParser());

app.use(requestLogger);

const CASCADE_ENABLED = (process.env.NCKH_CASCADE_ENABLED || "true").toLowerCase() !== "false";
if (CASCADE_ENABLED) {
	app.use(cascadeScoring);
}

setupSwagger(app);

app.get("/", (req: Request, res: Response, next: NextFunction) => {
	if (FE_BUILD_DIR) return next();
	res.json({
		message: "🚀 E-commerce API is running!",
		version: "1.0.0",
		docs: "/api-docs",
		timestamp: new Date().toISOString(),
	});
});

app.use("/api", routes);

if (CASCADE_ENABLED) {
	app.use("/api/admin/security", authMiddleware, adminMiddleware, securityRoutes);
}

if (FE_BUILD_DIR) {
	const buildDir = FE_BUILD_DIR;
	app.use(express.static(buildDir));
	app.use((req: Request, res: Response, next: NextFunction) => {
		if (req.method !== "GET" || req.path.startsWith("/api")) return next();
		res.sendFile(path.join(buildDir, "index.html"));
	});
}

app.use((req: Request, res: Response, next: NextFunction) => {
	const error = new Error("Not Found");
	(error as any).status = 404;
	next(error);
});

app.use(GlobalExceptionHandler);

export default app;
