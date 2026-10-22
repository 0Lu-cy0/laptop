import RedisConfig from "../config/redisClien";

class CacheService {
	private redis = RedisConfig.getInstance();

	async set(key: string, value: any, ttl: number = 3600): Promise<void> {
		await this.redis.set(key, JSON.stringify(value), "EX", ttl);
	}

	async get<T>(key: string): Promise<T | null> {
		const cached = await this.redis.get(key);
		return cached ? JSON.parse(cached) : null;
	}

	async del(key: string): Promise<void> {
		await this.redis.del(key);
	}

	async exists(key: string): Promise<boolean> {
		return (await this.redis.exists(key)) === 1;
	}

	async hset(key: string, field: string, value: any): Promise<void> {
		await this.redis.hset(key, field, JSON.stringify(value));
	}

	async hget<T>(key: string, field: string): Promise<T | null> {
		const value = await this.redis.hget(key, field);
		return value ? JSON.parse(value) : null;
	}

	async hgetall<T>(key: string): Promise<Record<string, T> | null> {
		const hash = await this.redis.hgetall(key);
		if (!hash || Object.keys(hash).length === 0) return null;

		const parsed: Record<string, T> = {};
		for (const [field, value] of Object.entries(hash)) {
			parsed[field] = JSON.parse(value as string);
		}
		return parsed;
	}

	async expire(key: string, seconds: number): Promise<void> {
		await this.redis.expire(key, seconds);
	}
}

export default new CacheService();
