// D6 — kiểm chứng live message tạo đánh giá (API-only, không cần browser).
// Chạy khi BE đã lên (vd: PORT=3063 từ worktree repo-d6):
//   BE_BASE_URL=http://127.0.0.1:3063 node scripts/verify-d6-review-message.mjs
// Quy ước:
//   - Chỉ tạo tài khoản test riêng tiền tố lista-d6- (email + phone duy nhất theo
//     timestamp từng lần chạy) và tự dọn review đã tạo (DELETE /api/reviews/:id).
//   - KHÔNG in token, cookie hay mật khẩu ra output.
//   - KHÔNG sleep cố định: readiness chỉ poll tới deadline, mỗi lần thử là 1 request thật.
//   - Thoát 0 khi mọi assert chính pass; khác 0 kèm lý do assert nào fail.
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BE_BASE_URL || "http://127.0.0.1:3063").replace(/\/$/, "");
const HERE = dirname(fileURLToPath(import.meta.url));
const FE_PAGE = process.env.FE_PAGE_PATH ||
  resolve(HERE, "..", "E-commerce-FE", "src", "pages", "user", "MyReviewsPage.tsx");
const FE_BUNDLE = process.env.FE_BUNDLE_PATH || ""; // chỉ kiểm tra khi được chỉ định rõ

const EXPECTED_BE_MESSAGE = "Tạo đánh giá thành công. Đánh giá của bạn đã được đăng.";
const EXPECTED_FE_TOAST = 'toast.success("Tạo đánh giá thành công! Đánh giá của bạn đã được đăng.");';
const FORBIDDEN = "chờ duyệt";

const failures = [];
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(name);
}

async function req(method, path, { body, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* giữ text để báo lỗi */ }
  return { status: res.status, headers: res.headers, json, text: text.slice(0, 500) };
}

// Poll readiness: thử thật tới deadline, không sleep cố định rồi đoán.
async function waitForServer(deadlineMs = 30000) {
  const start = Date.now();
  let lastErr = "";
  while (Date.now() - start < deadlineMs) {
    try {
      const r = await req("GET", "/api/products?limit=1");
      if (r.status < 500) return true;
      lastErr = `HTTP ${r.status}`;
    } catch (e) { lastErr = String(e?.cause?.code || e?.message || e); }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log(`FAIL  BE readiness (${BASE}) — last error: ${lastErr}`);
  return false;
}

function extractProducts(body) {
  if (Array.isArray(body)) return body;
  const d = body?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.products)) return d.products;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(body?.products)) return body.products;
  return [];
}

function extractReviews(body) {
  if (Array.isArray(body)) return body;
  const d = body?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.reviews)) return d.reviews;
  if (Array.isArray(body?.reviews)) return body.reviews;
  return [];
}

const ts = String(Date.now());
const email = `lista-d6-${ts}@example.test`;
const phoneNumber = `09${ts.slice(-8)}`;
const password = "ListaD6-1234";
let reviewId = null;
let cookie = "";

try {
  if (!(await waitForServer())) process.exit(2);

  // 1. Lấy 1 sản phẩm thật để đánh giá (không tự seed sản phẩm).
  const prodRes = await req("GET", "/api/products?limit=1");
  const products = extractProducts(prodRes.json);
  check("GET /api/products trả về ít nhất 1 sản phẩm", prodRes.status === 200 && products.length > 0, `HTTP ${prodRes.status}`);
  if (products.length === 0) throw new Error("no-product");
  const productId = products[0].id;
  console.log(`INFO  productId=${productId}`);

  // 2. Tài khoản test riêng tiền tố lista-d6-.
  const reg = await req("POST", "/api/auth/v1/register", {
    body: { firstName: "Lista", lastName: "D6", phoneNumber, email, password },
  });
  check("POST /api/auth/v1/register 201 (tài khoản lista-d6- riêng)", reg.status === 201, `HTTP ${reg.status} ${reg.json?.message || reg.text}`);
  if (reg.status !== 201) throw new Error("register-failed");

  const login = await req("POST", "/api/auth/v1/login", { body: { email, password } });
  const setCookie = login.headers.get("set-cookie") || "";
  cookie = setCookie.split(",").map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
  check("POST /api/auth/v1/login 200 + cấp cookie phiên", login.status === 200 && cookie.includes("accessToken"), `HTTP ${login.status}`);
  if (login.status !== 200 || !cookie.includes("accessToken")) throw new Error("login-failed");
  console.log(`INFO  test account=${email} (mật khẩu/token không in)`);

  // 3. Tạo review — điểm kiểm chứng chính của D6.
  const created = await req("POST", "/api/reviews", {
    cookie,
    body: {
      productId,
      rating: 5,
      title: "Đánh giá kiểm chứng D6",
      comment: "Nội dung kiểm chứng message đánh giá D6, đủ dài theo validate.",
    },
  });
  const msg = created.json?.message ?? "";
  const dataStatus = created.json?.data?.status;
  reviewId = created.json?.data?.id || null;
  check("POST /api/reviews 201", created.status === 201, `HTTP ${created.status} ${created.json?.message || created.text}`);
  check("BE message khớp duyệt-ngay (exact)", msg === EXPECTED_BE_MESSAGE, `nhận được: ${JSON.stringify(msg)}`);
  check("BE message chứa 'đã được đăng'", msg.includes("đã được đăng"));
  check("BE message KHÔNG chứa 'chờ duyệt'", !msg.includes(FORBIDDEN));
  check("Review trả về có status APPROVED (cơ chế duyệt không đổi)", dataStatus === "APPROVED", `status=${dataStatus}`);
  if (created.status !== 201) throw new Error("create-review-failed");

  // 4. Review hiện công khai ngay (khớp 'đã được đăng').
  const pub = await req("GET", `/api/reviews/product/${productId}?limit=50`);
  const visible = extractReviews(pub.json).some((r) => r.id === reviewId);
  check("Review mới hiện trong danh sách công khai của sản phẩm", pub.status === 200 && visible, `HTTP ${pub.status}, reviewId=${reviewId}`);

  // 5. Assert tĩnh: toast FE mới, không còn toast cũ.
  const feSrc = readFileSync(FE_PAGE, "utf8");
  check("FE MyReviewsPage.tsx chứa toast mới", feSrc.includes(EXPECTED_FE_TOAST));
  check("FE MyReviewsPage.tsx KHÔNG còn toast 'chờ duyệt'", !feSrc.includes(FORBIDDEN));
  if (FE_BUNDLE) {
    const bundle = readFileSync(FE_BUNDLE, "utf8");
    check("FE bundle chứa toast mới", bundle.includes("Đánh giá của bạn đã được đăng."));
    check("FE bundle KHÔNG chứa 'chờ duyệt'", !bundle.includes(FORBIDDEN));
  } else {
    console.log("INFO  bỏ qua assert bundle (chưa chỉ định FE_BUNDLE_PATH) — kiểm bằng grep tay sau build FE");
  }
} catch (e) {
  console.log(`ERROR ${e.message}`);
} finally {
  // Dọn dữ liệu test của chính lần chạy này (best-effort, không làm fail assert chính).
  if (reviewId && cookie) {
    try {
      const del = await req("DELETE", `/api/reviews/${reviewId}`, { cookie });
      console.log(`INFO  cleanup DELETE /api/reviews/${reviewId} -> HTTP ${del.status}`);
    } catch (e) { console.log(`WARN  cleanup thất bại: ${e.message}`); }
  }
}

console.log(failures.length === 0 ? "\nRESULT: ALL ASSERTS PASSED" : `\nRESULT: ${failures.length} ASSERT(S) FAILED: ${failures.join(" | ")}`);
process.exit(failures.length === 0 ? 0 : 1);
