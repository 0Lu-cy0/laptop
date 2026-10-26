// B2 — Script kiểm chứng cho đợt 2 (API-only, CHƯA CHẠY ở đợt 1 vì stack
// MySQL/Redis đang được điều phối viên dựng; xem NOT TESTED trong báo cáo).
//
// Mục tiêu: chứng minh ban (status -> "blocked") thu hồi luôn phiên đang sống
// nhờ bumpTokenVersion ở UserService.updateUserStatus, tái dùng cơ chế B3.
// Tài khoản kiểm thử tự tạo riêng, tiền tố lista-b2-, KHÔNG dùng tài khoản seed.
//
// Cách chạy (đợt 2, khi BE đã chạy):
//   BE_BASE_URL=http://localhost:3052 \
//   ADMIN_EMAIL=<email admin> ADMIN_PASSWORD=<mật khẩu admin> \
//   node verify-b2-ban-revokes-live-session.mjs
//
// Lưu ý:
// - Token nằm trong cookie HttpOnly (accessToken / refreshToken), không nằm
//   trong body login — script đọc Set-Cookie, không đoán body.
// - Không sleep / không polling: các bước chạy tuần tự bằng await.
// - Tài khoản lista-b2- được để lại ở trạng thái active cuối script (không có
//   endpoint xóa user); email + id in ra cuối log để điều phối viên dọn nếu cần.

const BASE = (process.env.BE_BASE_URL || "http://localhost:3052").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("FAIL (setup): thiếu ADMIN_EMAIL hoặc ADMIN_PASSWORD trong env — dừng, không đoán tài khoản admin.");
  process.exit(2);
}

let failures = 0;
function check(step, label, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"} [${step}] ${label}: got ${actual}, expected ${expected}`);
  return ok;
}
function fail(step, label, detail) {
  failures += 1;
  console.log(`FAIL [${step}] ${label}: ${detail}`);
}

// Đọc cookie từ Set-Cookie (undici getSetCookie, fallback header thường).
function cookiesFrom(res) {
  const out = {};
  const rawList =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")]
        : [];
  for (const line of rawList) {
    const [pair] = line.split(";");
    const eq = pair.indexOf("=");
    if (eq > 0) out[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return out;
}

async function req(method, path, { cookie, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json, cookies: cookiesFrom(res) };
}

const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const userEmail = `lista-b2-${runId}@example.com`;
const userPassword = "ListaB2!9xQw";
const userPhone = `09${String(Math.floor(10000000 + Math.random() * 89999999))}`;
let userId = null;
let oldAccess = null;
let oldRefresh = null;
let adminCookie = null;

try {
  // (0) Tạo tài khoản riêng cho lần chạy này.
  const reg = await req("POST", "/api/auth/v1/register", {
    body: {
      firstName: "ListaB2",
      lastName: "Test",
      phoneNumber: userPhone,
      email: userEmail,
      password: userPassword,
    },
  });
  check("0", "register tài khoản lista-b2-", reg.status, 201);
  userId = reg.json?.data?.id ?? reg.json?.id ?? null;
  if (!userId) fail("0", "register trả về user id", JSON.stringify(reg.json)?.slice(0, 200));

  // (1) User đăng nhập, lấy token + refresh token (qua cookie).
  const login = await req("POST", "/api/auth/v1/login", {
    body: { email: userEmail, password: userPassword },
  });
  check("1", "user đăng nhập", login.status, 200);
  oldAccess = login.cookies.accessToken;
  oldRefresh = login.cookies.refreshToken;
  if (!oldAccess) fail("1", "cookie accessToken sau login", "thiếu");
  if (!oldRefresh) fail("1", "cookie refreshToken sau login", "thiếu");

  // (1b) Baseline: token cũ đang dùng được trước khi ban.
  if (oldAccess) {
    const probe = await req("GET", "/api/users/myprofile", {
      cookie: `accessToken=${oldAccess}`,
    });
    check("1b", "token cũ gọi myprofile trước ban", probe.status, 200);
  }

  // (2) Admin đăng nhập + ban user (đường dialog Admin: PUT /admin/users/:id/status).
  const adminLogin = await req("POST", "/api/auth/v1/login", {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  check("2a", "admin đăng nhập", adminLogin.status, 200);
  if (adminLogin.cookies.accessToken) {
    adminCookie = `accessToken=${adminLogin.cookies.accessToken}`;
  } else {
    fail("2a", "cookie accessToken của admin", "thiếu");
  }
  if (userId && adminCookie) {
    const ban = await req("PUT", `/api/users/admin/users/${userId}/status`, {
      cookie: adminCookie,
      body: { status: "blocked" },
    });
    check("2b", "admin ban user (status blocked)", ban.status, 200);
  }

  // (3) Token cũ gọi API -> kỳ vọng 401 (middleware isTokenRevoked, tv cũ).
  if (oldAccess) {
    const afterBan = await req("GET", "/api/users/myprofile", {
      cookie: `accessToken=${oldAccess}`,
    });
    check("3", "token cũ gọi myprofile sau ban", afterBan.status, 401);
  }

  // (4) Refresh cũ -> kỳ vọng bị từ chối 401.
  if (oldRefresh) {
    const refresh = await req("POST", "/api/auth/v1/refresh", {
      cookie: `refreshToken=${oldRefresh}`,
    });
    check("4", "refresh token cũ sau ban", refresh.status, 401);
  }

  // (5) Đăng nhập mới khi đang bị ban -> kỳ vọng 403.
  const blockedLogin = await req("POST", "/api/auth/v1/login", {
    body: { email: userEmail, password: userPassword },
  });
  check("5", "đăng nhập mới khi bị ban", blockedLogin.status, 403);

  // (6) Admin unban (status active).
  if (userId && adminCookie) {
    const unban = await req("PUT", `/api/users/admin/users/${userId}/status`, {
      cookie: adminCookie,
      body: { status: "active" },
    });
    check("6", "admin unban user (status active)", unban.status, 200);
  }

  // (7) Đăng nhập lại -> kỳ vọng 200 và token mới dùng được.
  const relogin = await req("POST", "/api/auth/v1/login", {
    body: { email: userEmail, password: userPassword },
  });
  check("7a", "đăng nhập lại sau unban", relogin.status, 200);
  const newAccess = relogin.cookies.accessToken;
  if (!newAccess) fail("7a", "cookie accessToken sau đăng nhập lại", "thiếu");
  if (newAccess) {
    const probeNew = await req("GET", "/api/users/myprofile", {
      cookie: `accessToken=${newAccess}`,
    });
    check("7b", "token mới gọi myprofile sau unban", probeNew.status, 200);
  }

  // (7c) Token cũ KHÔNG sống lại sau unban (unban không hạ tv).
  if (oldAccess) {
    const oldAfterUnban = await req("GET", "/api/users/myprofile", {
      cookie: `accessToken=${oldAccess}`,
    });
    check("7c", "token cũ vẫn 401 sau unban (không hồi sinh)", oldAfterUnban.status, 401);
  }
} catch (err) {
  fail("run", "lỗi mạng / lỗi ngoài dự kiến", String(err?.message || err));
}

console.log("---");
console.log(`Tài khoản kiểm thử: ${userEmail} (id: ${userId ?? "?"}) — để lại trạng thái active.`);
if (failures > 0) {
  console.log(`KẾT QUẢ: ${failures} bước FAIL`);
  process.exit(1);
}
console.log("KẾT QUẢ: tất cả các bước PASS");
