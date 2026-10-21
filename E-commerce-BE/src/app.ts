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

// Error handling middleware
app.use((req: Request, res: Response, next: NextFunction) => {
	const error = new Error("Not Found");
	(error as any).status = 404;
	next(error);
});

// Global exception handler
app.use(GlobalExceptionHandler);

export default app;
