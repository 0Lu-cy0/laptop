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

app.use(morgan("dev"));
app.use(helmet());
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

app.get("/", (req: Request, res: Response) => {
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

app.use((req: Request, res: Response, next: NextFunction) => {
	const error = new Error("Not Found");
	(error as any).status = 404;
	next(error);
});

app.use(GlobalExceptionHandler);

export default app;
