#!/usr/bin/env node
/**
 * Kiểm chứng live endpoint PUT /users/admin/users/:id/role (đợt listA — role).
 *
 * Chạy:  BASE_URL=http://127.0.0.1:3064/api \
 *        LISTA_ADMIN_EMAIL=<email admin seed> LISTA_ADMIN_PASSWORD=<mật khẩu admin seed> \
 *        node scripts/verify-lista-role.js
 *
 * - Chỉ dùng API, không cần browser. Không sleep cố định — các bước chạy nối tiếp.
 * - Tự tạo tài khoản riêng tiền tố `lista-role-` (không dùng chung tài khoản seed,
 *   không đổi role của chính tài khoản seed admin).
 * - Tài khoản seed admin CHỈ làm actor gọi endpoint đổi role.
 * - Token JWT cũ vẫn mang claim role cũ: quyền mới chỉ có hiệu lực sau khi đăng
 *   nhập lại — script đăng nhập lại rồi mới assert quyền (bước 2a/2b/4).
 * - Thoát mã khác 0 nếu bất kỳ bước nào FAIL.
 *
 * Yêu cầu Node >= 18 (fetch toàn cục + headers.getSetCookie).
 */
"use strict";

const BASE = (process.env.BASE_URL || "http://127.0.0.1:3064/api").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.LISTA_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.LISTA_ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
	console.error("Thiếu LISTA_ADMIN_EMAIL hoặc LISTA_ADMIN_PASSWORD (không hard-code credential trong script).");
	process.exit(2);
}

const results = [];
function check(name, actual, expected, extra) {
	const ok = actual === expected;
	results.push({ name, ok, actual, expected });
	console.log(`${ok ? "PASS" : "FAIL"} | ${name} | thực tế=${actual} kỳ vọng=${expected}${extra ? " | " + extra : ""}`);
	return ok;
}
function checkTrue(name, cond, extra) {
	results.push({ name, ok: !!cond, actual: cond, expected: true });
	console.log(`${cond ? "PASS" : "FAIL"} | ${name}${extra ? " | " + extra : ""}`);
	return !!cond;
}

// Cookie jar tối giản: chỉ giữ accessToken (đủ cho authMiddleware, vốn cũng nhận Bearer).
function cookieFrom(res) {
	const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
	for (const c of setCookies) {
		const m = /^accessToken=([^;]+)/.exec(c);
		if (m) return `accessToken=${m[1]}`;
	}
	return null;
}

async function call(method, path, { cookie, body } = {}) {
	const res = await fetch(`${BASE}${path}`, {
		method,
		headers: {
			"Content-Type": "application/json",
			...(cookie ? { Cookie: cookie } : {}),
		},
		body: body ? JSON.stringify(body) : undefined,
	});
	let data = null;
	try {
		data = await res.json();
	} catch {
		/* thân rỗng / không phải JSON */
	}
	return { status: res.status, data, cookie: cookieFrom(res) };
}

async function login(email, password) {
	const r = await call("POST", "/auth/v1/login", { body: { email, password } });
	return r;
}

(async () => {
	// ---- Setup: admin đăng nhập + tạo tài khoản test riêng ----
	const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
	check("setup: admin đăng nhập", admin.status, 200);
	if (admin.status !== 200 || !admin.cookie) {
		console.log("DỪNG: không đăng nhập được bằng tài khoản admin actor.");
		process.exit(1);
	}
	const adminCookie = admin.cookie;

	const ts = String(Date.now());
	const subjectEmail = `lista-role-${ts}@example.com`;
	const subjectPassword = "ListaRole1";
	const subjectPhone = "09" + ts.slice(-8);
	const reg = await call("POST", "/auth/v1/register", {
		body: {
			firstName: "ListaRole",
			lastName: "Test",
			email: subjectEmail,
			phoneNumber: subjectPhone,
			password: subjectPassword,
		},
	});
	check("setup: đăng ký tài khoản lista-role-", reg.status, 201, `email=${subjectEmail}`);
	if (reg.status !== 201) {
		console.log("DỪNG: không tạo được tài khoản test riêng.");
		process.exit(1);
	}
	let subjectId = reg.data && reg.data.data && reg.data.data.id;
	if (!subjectId) {
		// Dự phòng: tìm id qua danh sách admin theo email.
		const list = await call("GET", `/users/admin/getAllUsers?search=${encodeURIComponent(subjectEmail)}`, {
			cookie: adminCookie,
		});
		const found = list.data && list.data.data && list.data.data.users &&
			list.data.data.users.find((u) => u.email === subjectEmail);
		subjectId = found && found.id;
	}
	checkTrue("setup: lấy được id tài khoản test", !!subjectId, `email=${subjectEmail}`);
	if (!subjectId) process.exit(1);

	// Token cũ của subject (role=user) — dùng ở bước 2a để chứng minh JWT cũ không đổi claim.
	const subjectLogin0 = await login(subjectEmail, subjectPassword);
	check("setup: subject đăng nhập lần đầu (role=user)", subjectLogin0.status, 200);
	checkTrue(
		"setup: subject ban đầu có role=user",
		subjectLogin0.data && subjectLogin0.data.data && subjectLogin0.data.data.role === "user",
		`role=${subjectLogin0.data && subjectLogin0.data.data && subjectLogin0.data.data.role}`,
	);
	const oldCookie = subjectLogin0.cookie;

	// ---- Bước 1: admin đổi role user -> admin: kỳ vọng 200 ----
	const toAdmin = await call("PUT", `/users/admin/users/${subjectId}/role`, {
		cookie: adminCookie,
		body: { role: "admin" },
	});
	check("1: admin đổi role user -> admin", toAdmin.status, 200);
	const roleAfterPut = (toAdmin.data && toAdmin.data.data && (toAdmin.data.data.newRole ||
		(toAdmin.data.data.user && toAdmin.data.data.user.role))) || null;
	checkTrue("1b: thân response ghi nhận role mới=admin", roleAfterPut === "admin", `newRole=${roleAfterPut}`);

	// ---- Bước 2a: token CŨ vẫn mang claim cũ -> gọi route admin kỳ vọng 403 ----
	const oldTokenAdminRoute = await call("GET", "/users/admin/getAllUsers", { cookie: oldCookie });
	check("2a: token cũ (trước khi đổi role) gọi route admin", oldTokenAdminRoute.status, 403);

	// ---- Bước 2b/3: đăng nhập LẠI -> profile role=admin, gọi route admin kỳ vọng 200 ----
	const subjectLogin1 = await login(subjectEmail, subjectPassword);
	check("2b: subject đăng nhập lại sau khi đổi role", subjectLogin1.status, 200);
	checkTrue(
		"2c: profile sau đăng nhập lại có role=admin",
		subjectLogin1.data && subjectLogin1.data.data && subjectLogin1.data.data.role === "admin",
		`role=${subjectLogin1.data && subjectLogin1.data.data && subjectLogin1.data.data.role}`,
	);
	const adminSearch = await call(
		"GET",
		`/users/admin/getAllUsers?search=${encodeURIComponent(subjectEmail)}`,
		{ cookie: adminCookie },
	);
	const listed = adminSearch.data && adminSearch.data.data && adminSearch.data.data.users &&
		adminSearch.data.data.users.find((u) => u.email === subjectEmail);
	checkTrue("2d: danh sách admin thấy role=admin", !!listed && listed.role === "admin", `role=${listed && listed.role}`);
	const newTokenAdminRoute = await call("GET", "/users/admin/getAllUsers", { cookie: subjectLogin1.cookie });
	check("3: token mới (sau đăng nhập lại) gọi route admin", newTokenAdminRoute.status, 200);

	// ---- Bước 4: đổi ngược admin -> user, đăng nhập lại -> gọi route admin kỳ vọng 403 ----
	const toUser = await call("PUT", `/users/admin/users/${subjectId}/role`, {
		cookie: adminCookie,
		body: { role: "user" },
	});
	check("4a: admin đổi ngược role admin -> user", toUser.status, 200);
	const subjectLogin2 = await login(subjectEmail, subjectPassword);
	check("4b: subject đăng nhập lại sau khi đổi ngược", subjectLogin2.status, 200);
	checkTrue(
		"4c: profile sau đăng nhập lại có role=user",
		subjectLogin2.data && subjectLogin2.data.data && subjectLogin2.data.data.role === "user",
		`role=${subjectLogin2.data && subjectLogin2.data.data && subjectLogin2.data.data.role}`,
	);
	const revertedAdminRoute = await call("GET", "/users/admin/getAllUsers", { cookie: subjectLogin2.cookie });
	check("4d: token sau đổi ngược gọi route admin", revertedAdminRoute.status, 403);

	// ---- Bước 5: role không hợp lệ -> 400; user không tồn tại -> 404 ----
	const invalidRole = await call("PUT", `/users/admin/users/${subjectId}/role`, {
		cookie: adminCookie,
		body: { role: "superadmin" },
	});
	check("5a: role không hợp lệ", invalidRole.status, 400);
	const missingUser = await call("PUT", "/users/admin/users/00000000-0000-0000-0000-000000000000/role", {
		cookie: adminCookie,
		body: { role: "admin" },
	});
	check("5b: user không tồn tại", missingUser.status, 404);

	// ---- Bước 6 (cổng kiểm admin): tài khoản thường tự đổi role -> 403 ----
	const nonAdminPut = await call("PUT", `/users/admin/users/${subjectId}/role`, {
		cookie: subjectLogin2.cookie,
		body: { role: "admin" },
	});
	check("6: tài khoản thường tự đổi role", nonAdminPut.status, 403);

	const failed = results.filter((r) => !r.ok);
	console.log(`\nTỔNG: ${results.length - failed.length}/${results.length} PASS. Tài khoản test: ${subjectEmail} (đã trả về role=user).`);
	if (failed.length > 0) {
		console.log("FAIL:");
		for (const f of failed) console.log(` - ${f.name}: thực tế=${f.actual} kỳ vọng=${f.expected}`);
		process.exit(1);
	}
})().catch((err) => {
	console.error("SCRIPT LỖI:", err);
	process.exit(1);
});
