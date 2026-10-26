import winston from "winston";

const logger = winston.createLogger({
	level: "info",
	format: winston.format.json(),
	transports: [
		new winston.transports.File({ filename: "error.log", level: "error" }),
		new winston.transports.File({ filename: "combined.log" }),
	],
});

// Console luôn bật (kể cả production) để lỗi — trong đó có lỗi mail —
// ra stdout/stderr và đọc được từ dashboard Render, thay vì chỉ nằm
// trong file error.log/combined.log trên đĩa.
logger.add(
	new winston.transports.Console({
		format: winston.format.simple(),
	})
);

export { logger };
