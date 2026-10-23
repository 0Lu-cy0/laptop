import RedisConfig from "../config/redisClien";

/**
 * Idempotency cho các endpoint TẠO ĐƠN (A16).
 *
 * Client gửi key qua header `Idempotency-Key` hoặc field `idempotencyKey`
 * trong body. Cùng một (userId, key):
 *  - Request đầu tiên giữ lock Redis (SET NX) và thực thi; thành công thì
 *    lưu lại nguyên response (status + body) trong 24h.
 *  - Request trùng trong lúc request đầu đang chạy: chờ tối đa ~3 giây để
 *    nhận lại response đã lưu; quá thời gian đó trả 409 sạch.
 *  - Request trùng sau khi đã xong: phát lại response gốc — KHÔNG tạo
 *    đơn thứ hai, không trừ kho/coupon lần nữa.
 * Redis lỗi -> fail-open (bỏ qua idempotency, log cảnh báo) để không chặn
 * luồng đặt hàng; lỗi DB thật vẫn được dịch sạch ở controller.
 */
const RESULT_TTL_SECONDS = 24 * 60 * 60;
const LOCK_TTL_SECONDS = 120;
const WAIT_ATTEMPTS = 15;
const WAIT_INTERVAL_MS = 200;

export interface StoredIdempotentResult {
	status: number;
	body: any;
}

class OrderIdempotencyService {
	private redis = RedisConfig.getInstance();

	private resultKey(userId: string, key: string): string {
		return `idem:order:result:${userId}:${key}`;
	}

	private lockKey(userId: string, key: string): string {
		return `idem:order:lock:${userId}:${key}`;
	}

	async getStoredResult(userId: string, key: string): Promise<StoredIdempotentResult | null> {
		try {
			const raw = await this.redis.get(this.resultKey(userId, key));
			return raw ? (JSON.parse(raw) as StoredIdempotentResult) : null;
		} catch (error) {
			console.error("Idempotency getStoredResult error:", error);
			return null;
		}
	}

	async tryAcquireLock(userId: string, key: string): Promise<boolean> {
		try {
			const result = await this.redis.set(
				this.lockKey(userId, key),
				"1",
				"EX",
				LOCK_TTL_SECONDS,
				"NX",
			);
			return result === "OK";
		} catch (error) {
			console.error("Idempotency tryAcquireLock error (fail-open):", error);
			return true;
		}
	}

	async waitForResult(userId: string, key: string): Promise<StoredIdempotentResult | null> {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL_MS));
			const stored = await this.getStoredResult(userId, key);
			if (stored) return stored;
		}
		return null;
	}

	async storeResult(userId: string, key: string, status: number, body: any): Promise<void> {
		try {
			await this.redis.set(
				this.resultKey(userId, key),
				JSON.stringify({ status, body }),
				"EX",
				RESULT_TTL_SECONDS,
			);
		} catch (error) {
			console.error("Idempotency storeResult error:", error);
		} finally {
			await this.releaseLock(userId, key);
		}
	}

	async releaseLock(userId: string, key: string): Promise<void> {
		try {
			await this.redis.del(this.lockKey(userId, key));
		} catch (error) {
			console.error("Idempotency releaseLock error:", error);
		}
	}

	private userLockKey(userId: string): string {
		return `idem:order:userlock:${userId}`;
	}

	/**
	 * Khoá tạo đơn THEO USER (A16): tuần tự hoá các lần tạo đơn của cùng
	 * một tài khoản kể cả khi client không gửi Idempotency-Key — cú
	 * double-submit cổ điển (hai request song song cùng đọc một giỏ trước
	 * khi bên nào kịp xoá item) sẽ bị chặn: request sau chờ khoá, tới lượt
	 * thì giỏ đã rỗng và nhận 400 sạch thay vì tạo đơn trùng. Chờ tối đa
	 * ~5 giây; Redis lỗi -> fail-open (trả token rỗng = coi như có khoá).
	 */
	async acquireUserOrderLock(userId: string): Promise<string | null> {
		const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
		const deadline = Date.now() + 5000;
		for (;;) {
			try {
				const result = await this.redis.set(this.userLockKey(userId), token, "EX", 30, "NX");
				if (result === "OK") return token;
			} catch (error) {
				console.error("Idempotency acquireUserOrderLock error (fail-open):", error);
				return token;
			}
			if (Date.now() >= deadline) return null;
			await new Promise((resolve) => setTimeout(resolve, 150));
		}
	}

	async releaseUserOrderLock(userId: string, token: string): Promise<void> {
		try {
			await this.redis.eval(
				"if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
				1,
				this.userLockKey(userId),
				token,
			);
		} catch (error) {
			console.error("Idempotency releaseUserOrderLock error:", error);
		}
	}
}

export default new OrderIdempotencyService();
