import Redis from "ioredis";

class RedisConfig {
	private static instance: Redis;

	static getInstance(): Redis {
		if (!RedisConfig.instance) {
			const redisUrl =
				process.env.REDIS_URL ||
				`redis://${process.env.REDIS_HOST || "localhost"}:${process.env.REDIS_PORT || "6379"}`;
			RedisConfig.instance = new Redis(redisUrl);

			RedisConfig.instance.on("connect", () => {
			});

			RedisConfig.instance.on("error", (err) => {
				console.error("❌ Redis connection error:", err);
			});
		}
		return RedisConfig.instance;
	}

	static async disconnect(): Promise<void> {
		if (RedisConfig.instance) {
			await RedisConfig.instance.quit();
		}
	}
}

export default RedisConfig;
