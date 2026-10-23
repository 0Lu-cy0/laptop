import RedisConfig from "../config/redisClien";

// Cơ chế thu hồi token theo người dùng (dùng cho B3 — đổi mật khẩu):
// mỗi user có một "phiên bản token" (số nguyên) lưu trong Redis.
// Token JWT mang claim `tv` = phiên bản tại thời điểm phát hành.
// Khi đổi mật khẩu thành công, phiên bản được tăng lên → mọi token đã phát
// hành trước đó (tv cũ) đều bị coi là đã thu hồi ở middleware + refresh.
// Token phát hành trước đợt sửa này không có claim `tv` → được hiểu là tv=0,
// khớp với phiên bản mặc định 0 của user chưa từng đổi mật khẩu.
const VERSION_KEY = (userId: string) => `user-token-version:${userId}`;

// TTL phải dài hơn vòng đời refresh token dài nhất (7 ngày) để việc thu hồi
// không tự hết hiệu lực trước token. Sau 8 ngày mọi token cũ đều đã hết hạn.
const VERSION_TTL_SEC = 8 * 24 * 60 * 60;

export async function getTokenVersion(userId: string): Promise<number> {
	if (!userId) return 0;
	const redis = RedisConfig.getInstance();
	const raw = await redis.get(VERSION_KEY(userId));
	const version = raw ? parseInt(raw, 10) : 0;
	return Number.isFinite(version) ? version : 0;
}

export async function bumpTokenVersion(userId: string): Promise<number> {
	const redis = RedisConfig.getInstance();
	const version = await redis.incr(VERSION_KEY(userId));
	await redis.expire(VERSION_KEY(userId), VERSION_TTL_SEC);
	return version;
}

export async function isTokenRevoked(userId: string, tokenVersion: unknown): Promise<boolean> {
	if (!userId) return false;
	const current = await getTokenVersion(userId);
	const tv = typeof tokenVersion === "number" ? tokenVersion : 0;
	return tv !== current;
}
