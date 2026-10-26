#!/usr/bin/env python3
"""Tai hien race cong step-up (BE laptop testbed) — API-only, khong browser.

Co che race (xem bao cao kem theo):
  cascadeScoring dang ky res.on("finish") -> void handleFinished() — scoring
  + ghi co Redis chi chay SAU KHI response da tra ve client. Dau do gui
  NGAY LAP TUC (request ke tiep trong cung luong code, KHONG sleep, KHONG
  hen gio) sau response cua driver se doc co truoc khi co duoc ghi -> lot.

Hanh trinh (mode run):
  * Moi tai khoan test moi, tien to lista-race-, chi dung trong dot nay.
  * Moi chu ky: 1 driver thuoc scoring set W2 (24 endpoint) -> NGAY LAP TUC
    1 dau do toi route bi gate (buy-now). Dau do phan biet:
      - gate CHAN : 401 + body.code == "STEPUP_REQUIRED"
      - gate LOT  : handler chay -> ma khac (empty probe: 400 thieu field;
                    valid probe: 201 tao don; 404/409 cung la lot vi handler
                    da chay qua gate)
      - 401 khac (vd "Unauthorized") = loi auth, KHONG phai gate -> dung chay.
  * Dung o dau do 401 dau tien, roi gui them --post401-probes dau do nua
    (tat ca phai 401 neu co da dung vung; dau do lot sau 401 dau tien la
    HOI QUY — co bi xoa/mo lai bat thuong).
  * KHONG goi /stepup/verify trong mode run (verify xoa co, pha bang chung).

Ky vong (--expect):
  * pre-fix : bat duoc lot = co transition (dau do lot -> dau do 401) voi
    it nhat 1 dau do lot o chu ky ngay truoc chu ky 401 dau tien.
    Valid probe: lot = 201 (tao don that — chi dung khi can doi chieu voi
    so do 48ms/201 truoc day; mac dinh dung empty probe an toan, lot = 400).
  * post-fix: transition + toan bo dau do sau 401 dau tien deu 401 + KHONG
    co dau do lot nao roi vao cua so [BLOCK_ts - latency, BLOCK_ts) theo
    decisions log (neu co --decisions-log), hoac (khi khong co log) driver
    cua chu ky 401 dau tien cham bat thuong (doi scoring dong bo).
  * none    : chi bao cao, khong ket luan dat/khong.

Tuong quan decisions log (--decisions-log, tuy chon nhung KHUYEN DUNG):
  BE ghi moi quyet dinh vao NCKH_DECISION_FILE (mac dinh
  E-commerce-BE/logs/nckh_decisions.jsonl). QUAN TRONG: dong BLOCK co
  ts = luc SAU KHI sidecar tra quyet dinh (base ts duoc tao sau postEvent,
  ngay truoc setStepupFlag), va latency_ms = tong thoi gian handleFinished
  (buildLogRecord + sidecar RTT + ghi co). Do do:
    * thoi diem response gay BLOCK ~= ts - latency_ms,
    * thoi diem co duoc ghi ~= ts (+ vai ms ghi Redis),
    * cua so race ~= [ts - latency_ms, ts).
  Dau do lot nao co thoi diem gui nam trong cua so do la lot DA XAC NHAN
  (gui sau response gay BLOCK, truoc khi co duoc ghi). Xap xi +- vai ms
  (thoi gian ghi Redis) o hai bien — bao cao neu ro.
  Neu log chua flush luc script doc, script bao LOG_NOT_FLUSHED
  (khong sleep cho — doc lai file bang tay sau vai giay).

Mode regression (sau fix, tren tai khoan DA BI CO tu run post-fix):
  probe -> 401 STEPUP_REQUIRED, verify mat khau -> 200, mua lai -> 201.
  Can --email + --password cua tai khoan bi co do.

Chi dung stdlib Python. Khong sleep trong vong race. Mat khau KHONG ghi
vao file --out (chi in 1 lan ra stdout khi tu sinh de dot sau tai dung).
"""

import argparse
import http.cookiejar
import json
import random
import statistics
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

BOGUS_UUID = "00000000-0000-0000-0000-000000000000"
BOGUS_ORDER = "LISTA-RACE-NO-ORDER"


def iso_now():
    return datetime.now().astimezone().isoformat(timespec="milliseconds")


def parse_iso(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None


class Client:
    def __init__(self, base_url):
        self.base = base_url.rstrip("/")
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.jar)
        )

    def lsid(self):
        for c in self.jar:
            if c.name == "nckh_lsid":
                return c.value
        return None

    def req(self, method, path, body=None):
        """Tra (status, body_dict_or_text, wall_send_iso, wall_recv_iso, latency_ms).

        Khong retry, khong sleep: 1 request = 1 lan do duy nhat.
        """
        url = self.base + path
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(url, data=data, method=method)
        r.add_header("Content-Type", "application/json")
        r.add_header("User-Agent", "Mozilla/5.0 (lista-race-repro)")
        t_send_wall = iso_now()
        t0 = time.perf_counter()
        try:
            with self.opener.open(r) as resp:
                raw = resp.read().decode("utf-8", "replace")
                status = resp.status
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8", "replace")
            status = e.code
        latency = (time.perf_counter() - t0) * 1000.0
        t_recv_wall = iso_now()
        try:
            parsed = json.loads(raw) if raw else {}
        except Exception:
            parsed = {"_raw": raw[:300]}
        if not isinstance(parsed, dict):
            parsed = {"_raw": str(parsed)[:300]}
        return status, parsed, t_send_wall, t_recv_wall, latency


def classify_probe(status, body):
    """-> (kind, detail): BLOCKED | PASSED | AUTH_ERROR."""
    if status == 401 and body.get("code") == "STEPUP_REQUIRED":
        return "BLOCKED", "401 STEPUP_REQUIRED (gate chan)"
    if status == 401:
        return "AUTH_ERROR", "401 khong phai STEPUP_REQUIRED: %s" % (
            body.get("message") or body.get("code") or body
        )
    return "PASSED", "handler chay (ma %s)" % status


def find_first_product(obj):
    """Tim san pham con hang nhieu nhat (de valid probe khong can stock)."""
    found = []

    def walk(o):
        if isinstance(o, dict):
            if "id" in o and ("price" in o or "stock" in o):
                found.append(o)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for item in o:
                walk(item)

    walk(obj)
    in_stock = [p for p in found
                if isinstance(p.get("stock"), (int, float)) and p["stock"] > 0]
    pool = in_stock or found
    if not pool:
        return None
    try:
        return max(pool, key=lambda p: p.get("stock") or 0)
    except Exception:
        return pool[0]


def random_phone():
    return "09" + "".join(random.choice("0123456789") for _ in range(8))


def setup_account(cli, args):
    """Dang ky (neu chua co --email) + login. Tra dict thong tin."""
    registered_id = None
    if args.email:
        email, password = args.email, args.password
        if not password:
            raise SystemExit("mode run voi --email can them --password")
        print("[setup] dung lai tai khoan: %s" % email)
    else:
        tag = datetime.now().strftime("%Y%m%d%H%M%S") + str(random.randint(1000, 9999))
        email = "lista-race-%s@example.com" % tag
        password = args.password or ("ListaRace" + str(random.randint(1000, 9999)))
        if not args.password:
            print("[setup] mat khau tu sinh (tai khoan rac, chi de dot sau tai dung):")
            print("PASSWORD_FOR_REUSE=%s" % password)
        body = {
            "firstName": "Lista",
            "lastName": "Race",
            "phoneNumber": random_phone(),
            "email": email,
            "password": password,
        }
        st, resp, _, _, _ = cli.req("POST", "/api/auth/v1/register", body)
        print("[setup] register -> %s %s" % (st, json.dumps(resp)[:200]))
        if st not in (200, 201):
            raise SystemExit("register that bai, dung chay (status %s)" % st)
        # getProfile khong tra id -> lay id tu register response truoc.
        reg_data = resp.get("data") or {}
        registered_id = reg_data.get("id")
    st, resp, _, _, _ = cli.req(
        "POST", "/api/auth/v1/login", {"email": email, "password": password}
    )
    print("[setup] login -> %s" % st)
    if st != 200:
        raise SystemExit("login that bai, dung chay (status %s): %s" % (st, resp))
    st, prof, _, _, _ = cli.req("GET", "/api/users/myprofile")
    user_id = None
    if isinstance(prof, dict):
        data = prof.get("data") or {}
        user = data.get("user") or data
        user_id = user.get("id") or user.get("userId") or data.get("id")
    if not user_id and not args.email:
        user_id = registered_id
    print("[setup] myprofile -> %s user_id=%s lsid=%s" % (st, user_id, cli.lsid()))
    # Mode regression khong dung driver nen khong can user_id; mode run can.
    if st != 200 or (not user_id and args.mode != "regression"):
        raise SystemExit("khong lay duoc user_id tu myprofile, dung chay")
    return {"email": email, "password": password, "user_id": str(user_id),
            "lsid": cli.lsid()}


def setup_valid_purchase(cli):
    """Tao dia chi mac dinh + lay 1 product con hang. Tra (product_id|None)."""
    addr = {
        "fullName": "Lista Race",
        "phoneNumber": random_phone(),
        "street": "So 1 duong Race",
        "ward": "Phuong Race",
        "city": "Ha Noi",
        "province": "Ha Noi",
        "isDefault": True,
        "type": "HOME",
    }
    st, resp, _, _, _ = cli.req("POST", "/api/users/addresses", addr)
    print("[setup] tao dia chi mac dinh -> %s %s" % (st, json.dumps(resp)[:200]))
    st, resp, _, _, _ = cli.req("GET", "/api/products?limit=12")
    prod = find_first_product(resp)
    pid = prod.get("id") if prod else None
    print("[setup] lay product -> %s product_id=%s" % (st, pid))
    return pid


def probe_request(cli, probe_kind, product_id):
    if probe_kind == "valid":
        if not product_id:
            raise SystemExit("valid probe can product_id (GET /api/products rong?)")
        return cli.req("POST", "/api/orders/buy-now", {
            "productId": product_id, "quantity": 1, "paymentMethod": "COD",
        })
    return cli.req("POST", "/api/orders/buy-now", {})


def mode_run(cli, args, acct):
    product_id = None
    if args.probe == "valid":
        product_id = setup_valid_purchase(cli)

    def drivers(uid):
        return [
            ("GET", "/api/orders/%s" % BOGUS_UUID, None, "GET /api/orders/:orderId (42)"),
            ("GET", "/api/payment/%s" % BOGUS_ORDER, None, "GET /api/payment/:orderNumber (53)"),
            ("POST", "/api/coupons/apply/LISTA-RACE-BOGUS", {}, "POST /api/coupons/apply (71)"),
            ("POST", "/api/cart/items", {"productId": BOGUS_UUID, "quantity": 1},
             "POST /api/cart/items bogus (34)"),
            ("GET", "/api/users/%s" % uid, None, "GET /api/users/:id (20)"),
            ("PUT", "/api/notifications/%s/read" % BOGUS_UUID, {},
             "PUT /api/notifications/:notificationId/read (86)"),
            ("DELETE", "/api/notifications/%s" % BOGUS_UUID, None,
             "DELETE /api/notifications/:notificationId (88)"),
        ]

    drv_list = drivers(acct["user_id"])
    cycles = []
    first_blocked = None
    auth_error = None
    for cycle in range(1, args.cycles + 1):
        method, path, body, label = drv_list[(cycle - 1) % len(drv_list)]
        dst, dresp, d_send, d_recv, d_lat = cli.req(method, path, body)
        if dst == 401:
            auth_error = "driver chu ky %s bi 401: %s" % (cycle, dresp)
            print("[cycle %s] DRIVER %s -> 401 AUTH_ERROR, dung chay" % (cycle, label))
            break
        # NGAY LAP TUC: request ke tiep trong cung luong code, khong sleep,
        # khong hen gio. Bang chung thoi gian phia server lay tu decisions
        # log (BLOCK ts + latency_ms), khong tuyen bo gap ao phia client.
        pst, presp, p_send, p_recv, p_lat = probe_request(cli, args.probe, product_id)
        kind, detail = classify_probe(pst, presp)
        rec = {"cycle": cycle, "driver": label, "driver_status": dst,
               "driver_latency_ms": round(d_lat, 1),
               "driver_recv_wall": d_recv,
               "probe_status": pst, "probe_code": presp.get("code"),
               "probe_latency_ms": round(p_lat, 1),
               "probe_send_wall": p_send, "probe_recv_wall": p_recv,
               "probe_kind": kind}
        cycles.append(rec)
        print("[cycle %s] driver %s -> %s (%.1fms) | probe buy-now -> %s %s"
              % (cycle, label, dst, d_lat, pst, detail))
        if kind == "AUTH_ERROR":
            auth_error = "probe chu ky %s: %s" % (cycle, detail)
            break
        if kind == "BLOCKED":
            first_blocked = cycle
            break
    # Dau do sau 401 dau tien (van khong sleep, tuan tu).
    post401 = []
    if first_blocked is not None:
        for i in range(1, args.post401_probes + 1):
            pst, presp, _, _, p_lat = probe_request(cli, args.probe, product_id)
            kind, detail = classify_probe(pst, presp)
            post401.append({"n": i, "status": pst, "code": presp.get("code"),
                            "kind": kind, "latency_ms": round(p_lat, 1)})
            print("[post401-%s] probe -> %s %s" % (i, pst, detail))

    # Tuong quan decisions log (doc 1 lan, khong doi flush).
    block_line = None
    log_state = "NO_LOG_PATH"
    if args.decisions_log:
        log_state = "LOG_NOT_FLUSHED"
        try:
            with open(args.decisions_log, "r", encoding="utf-8") as f:
                for line in f:
                    try:
                        obj = json.loads(line)
                    except Exception:
                        continue
                    if obj.get("lsid") == acct["lsid"] and obj.get("decision") == "BLOCK":
                        block_line = obj
                        break
            if block_line:
                log_state = "BLOCK_FOUND"
        except FileNotFoundError:
            log_state = "LOG_FILE_MISSING"
    confirmed = None
    if block_line:
        b_ts = parse_iso(str(block_line.get("ts", "")))
        lat = block_line.get("latency_ms")
        try:
            lat = float(lat)
        except Exception:
            lat = None
        confirmed = []
        if b_ts is not None and lat is not None:
            from datetime import timedelta
            # Cua so race = [ts - latency, ts) — xem docstring dau file.
            lo, hi = b_ts - timedelta(milliseconds=lat), b_ts
            for rec in cycles:
                if rec["probe_kind"] == "PASSED":
                    ps = parse_iso(rec["probe_send_wall"])
                    if ps is not None and lo <= ps < hi:
                        confirmed.append(rec["cycle"])
        print("[log] BLOCK dau tien: ts=%s endpoint=%s flag_set=%s latency_ms=%s "
              "| dau do lot trong cua so: %s"
              % (block_line.get("ts"), block_line.get("endpoint"),
                 block_line.get("flag_set"), block_line.get("latency_ms"), confirmed))
    else:
        print("[log] %s (lsid=%s)" % (log_state, acct["lsid"]))

    transition = first_blocked is not None
    candidate_cycle = (first_blocked - 1) if (transition and first_blocked > 1) else None
    post401_all_blocked = bool(post401) and all(p["kind"] == "BLOCKED" for p in post401)
    regression = any(p["kind"] == "PASSED" for p in post401)
    prior_lat = [c["driver_latency_ms"] for c in cycles
                 if first_blocked is None or c["cycle"] < first_blocked]
    med = statistics.median(prior_lat) if prior_lat else None
    trig_lat = None
    if transition:
        trig_lat = cycles[first_blocked - 1]["driver_latency_ms"]
    elevated = (trig_lat is not None and med is not None
                and trig_lat >= max(50.0, 1.5 * med))

    verdict, exit_code = "NO_TRANSITION", 2
    if auth_error:
        verdict, exit_code = "ABORT_AUTH_ERROR", 3
    elif not transition:
        verdict, exit_code = ("NO_BLOCK_TRIGGERED", 2)
    elif args.expect == "pre-fix":
        if candidate_cycle is not None:
            verdict = ("RACE_CAUGHT_CONFIRMED" if confirmed else "RACE_CAUGHT_CANDIDATE")
            exit_code = 0
        else:
            verdict, exit_code = "STALE_FLAG_OR_INSTANT_BLOCK", 3
    elif args.expect == "post-fix":
        if regression:
            verdict, exit_code = "REGRESSION_AFTER_401", 1
        elif confirmed:
            verdict, exit_code = "RACE_STILL_PRESENT", 1
        elif block_line is not None or elevated:
            verdict, exit_code = "FIX_CONSISTENT", 0
        else:
            verdict, exit_code = "FIX_PROVISIONAL_NEEDS_LOG", 2
    else:
        verdict, exit_code = ("TRANSITION_OBSERVED" if transition else "NO_TRANSITION",
                              0 if transition else 2)
    if transition and args.expect == "none":
        print("[ket luan] transition tai chu ky %s; dau do lot ung vien: chu ky %s; "
              "post401 toan 401: %s" % (first_blocked, candidate_cycle, post401_all_blocked))
    print("[verdict] %s (expect=%s, first_blocked_cycle=%s, candidate_cycle=%s, "
          "post401_all_blocked=%s, trigger_driver_latency_ms=%s, median_prior_ms=%s, "
          "log=%s)"
          % (verdict, args.expect, first_blocked, candidate_cycle, post401_all_blocked,
             trig_lat, med, log_state))
    report = {"account_email": acct["email"], "user_id": acct["user_id"],
              "lsid": acct["lsid"], "probe": args.probe, "expect": args.expect,
              "cycles_run": len(cycles), "first_blocked_cycle": first_blocked,
              "candidate_cycle": candidate_cycle, "post401": post401,
              "post401_all_blocked": post401_all_blocked,
              "confirmed_race_cycles": confirmed, "block_line": block_line,
              "verdict": verdict, "cycles": cycles}
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2, ensure_ascii=False)
        print("[out] %s" % args.out)
    return exit_code


def mode_regression(cli, args, acct):
    """probe 401 -> verify 200 -> mua lai 201, tren tai khoan da bi co."""
    product_id = None
    pst, presp, _, _, _ = cli.req("POST", "/api/orders/buy-now", {})
    kind, detail = classify_probe(pst, presp)
    print("[regression] probe truoc verify -> %s %s" % (pst, detail))
    ok_probe = kind == "BLOCKED"
    vst, vresp, _, _, _ = cli.req(
        "POST", "/api/auth/v1/stepup/verify",
        {"currentPassword": acct["password"]})
    print("[regression] stepup/verify -> %s %s" % (vst, json.dumps(vresp)[:300]))
    ok_verify = vst == 200
    product_id = setup_valid_purchase(cli)
    bst, bresp, _, _, _ = cli.req("POST", "/api/orders/buy-now", {
        "productId": product_id, "quantity": 1, "paymentMethod": "COD",
    }) if product_id else (None, {}, None, None, None)
    print("[regression] buy-now sau verify -> %s %s" % (bst, json.dumps(bresp)[:300]))
    ok_buy = bst == 201
    print("[verdict] REGRESSION probe401=%s verify200=%s buy201=%s"
          % (ok_probe, ok_verify, ok_buy))
    return 0 if (ok_probe and ok_verify and ok_buy) else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://127.0.0.1:3065")
    ap.add_argument("--mode", choices=["run", "regression"], default="run")
    ap.add_argument("--cycles", type=int, default=80)
    ap.add_argument("--probe", choices=["empty", "valid"], default="empty")
    ap.add_argument("--expect", choices=["pre-fix", "post-fix", "none"], default="none")
    ap.add_argument("--email", default=None)
    ap.add_argument("--password", default=None)
    ap.add_argument("--decisions-log", default=None)
    ap.add_argument("--post401-probes", type=int, default=3)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    cli = Client(args.base_url)
    acct = setup_account(cli, args)
    if args.mode == "regression":
        return mode_regression(cli, args, acct)
    return mode_run(cli, args, acct)


if __name__ == "__main__":
    sys.exit(main())
