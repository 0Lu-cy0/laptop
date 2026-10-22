import express, { Request, Response, NextFunction, Application } from "express";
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

// Middlewares
app.use(morgan("dev"));
app.use(helmet());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Apply centralized CORS middleware
app.use(WebConfig.corsMiddleware);

// Parse cookies for HttpOnly cookie support
app.use(cookieParser());

// Ghi log hanh vi request phuc vu de tai NCKH (JSONL, bat/tat bang NCKH_LOG_ENABLED)
app.use(requestLogger);

// YC4: cham diem cascade sau moi response (hook "finish", khong chan request).
// Bat/tat bang NCKH_CASCADE_ENABLED (mac dinh bat). Tat -> chi con ghi log.
const CASCADE_ENABLED = (process.env.NCKH_CASCADE_ENABLED || "true").toLowerCase() !== "false";
if (CASCADE_ENABLED) {
	app.use(cascadeScoring);
}

// Setup Swagger documentation
setupSwagger(app);

// Root route
app.get("/", (req: Request, res: Response) => {
	res.json({
		message: "🚀 E-commerce API is running!",
		version: "1.0.0",
		docs: "/api-docs",
		timestamp: new Date().toISOString(),
	});
});

// Routes
app.use("/api", routes);

// YC4: API giam sat an ninh cho admin (chi khi cascade bat).
// Ghi chu (RC-N2): cac route mount moi nay la ha tang tich hop — khong thuoc
// tap cham 24 endpoint va khong phai tin hieu detection; request toi chung van
// di qua S1/S2 (ghi log + cap nhat cua so) nhu moi request khac.
if (CASCADE_ENABLED) {
	app.use("/api/admin/security", authMiddleware, adminMiddleware, securityRoutes);
}

// Error handling middleware
app.use((req: Request, res: Response, next: NextFunction) => {
	const error = new Error("Not Found");
	(error as any).status = 404;
	next(error);
});

// Global exception handler
app.use(GlobalExceptionHandler);

export default app;
