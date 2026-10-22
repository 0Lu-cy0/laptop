#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_engine_hc_alignment.py — W-HC1: test cho chặng hiệu chuẩn F-W4-2.

Bao phủ (theo SPEC_Hieu_chuan.md §3 ADR-HC-01/02/03 + §5.1):
  T1  Căn chỉnh cổng đếm MIN_REQ (ADR-HC-01): cổng chỉ đếm record thuộc
      đoạn authenticated; record tiền-đăng-nhập đã stitch + login không
      đếm; lát cắt cửa sổ vẫn chứa ngữ cảnh tiền-đăng-nhập.
  T1b Ca (iii) HC1b (Phụ lục A SPEC hiệu chuẩn): record không kèm token
      rơi vào phiên owner đang mở (cùng lsid) ĐƯỢC đếm như phía converter
      (segment "authenticated", converter_v4.py:845) -> tại request thuộc
      tập chấm kế tiếp, hai phía cùng n_auth và cùng kết luận chấm.
  T2  Snapshot/restore: n_auth_behavioral + has_scored_window giữ đúng
      qua vòng snapshot; snapshot định dạng cũ (thiếu 2 trường) nạp
      không lỗi và cho hành vi an toàn (bộ đếm suy về 0 -> insufficient_data
      cho tới khi tích lũy lại đủ record authenticated; has_scored_window
      suy từ watched/terminated/streak).
  T3  Tương thích ngược: config v4.1 hiện hành (không t2_high_first /
      M_first) -> replay cửa sổ chấm đầu của journey j1/j2 tái dựng từ
      snapshot_windows_backup_20261022_0715.jsonl cho s1/s2/quyết định
      khớp số đã ghi sống (dung sai Δs1 <= 1e-06, Δs2 <= 1e-03 so với số
      chính xác đã tính lại độc lập ở work/yc4/logs/qa_l2_model_stat.md §2:
      j1 s1=0.8823550047 s2=6.8098597560; j2 s1=0.9848573433
      s2=6.2847785950; số ghi sống làm tròn: j1 0.8824/6.81 BLOCK,
      j2 0.9849/6.28 BLOCK).
  T4  Tham số cửa sổ đầu (ADR-HC-02/03): t2_high_first và M_first chỉ
      tác động ở cửa sổ được chấm đầu tiên; đường s1 >= th_hi không đổi;
      cửa sổ bị insufficient_data không tính là cửa sổ được chấm.

Chạy: ~/workspace/nckh/venv/bin/python tests/test_engine_hc_alignment.py
Thoát 0 = PASS tất cả, 1 = FAIL.
"""
import copy
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent          # cascade-service/tests
SERVICE = HERE.parent                            # cascade-service
LAPTOP_REVIEW = SERVICE.parent.parent.parent     # laptop_review
MODELS = SERVICE / "models"
SNAPSHOT_0715 = (LAPTOP_REVIEW / "work" / "yc4" / "logs" /
                 "snapshot_windows_backup_20261022_0715.jsonl")

sys.path.insert(0, str(SERVICE))

import loaders  # noqa: E402
from engine_v4 import CascadeEngine, _Session  # noqa: E402

FAILURES = []


def check(name, cond, detail=""):
    print(f"  [{'PASS' if cond else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))
    if not cond:
        FAILURES.append(name)


def load_thresholds():
    cfg = json.loads((MODELS / "cascade_config.json").read_text())
    out = {}
    for mode, th in cfg["thresholds"].items():
        t = dict(th)
        if isinstance(t.get("th_lo"), str):
            t["th_lo"] = float(t["th_lo"])
        t["M"] = int(t["M"])
        out[mode] = t
    return cfg, out


def load_maps():
    em = json.loads((MODELS / "endpoint_map.json").read_text())
    endpoint_map = {str(k): int(v) for k, v in em["endpoint_map"].items()}
    scoring = set(em.get("scoring_set_w2_ids") or em.get("scoring_set_ids") or [])
    sensitive = {"%s %s" % (m, t) for m, t in em.get("sensitive_set", [])}
    admin = {"%s %s" % (m, t) for m, t in em.get("admin_set", [])}
    return endpoint_map, scoring, sensitive, admin


def ev(unix, method, endpoint, status=200, auth=False, user_id=None,
       lsid="L", role="customer"):
    return {"unix": float(unix), "method": method, "endpoint": endpoint,
            "status": status, "auth": auth, "user_id": user_id,
            "lsid": lsid, "role": role, "ip": "127.0.0.1", "ua": "hc1-test/1.0"}


# ---------------------------------------------------------------------------
# T1 — căn chỉnh cổng đếm MIN_REQ
# ---------------------------------------------------------------------------
def test_min_req_alignment(engine):
    print("T1: căn chỉnh cổng đếm MIN_REQ (ADR-HC-01)")
    uid, lsid = "user-hc1-t1", "lsid-hc1-t1"
    t = 1_700_000_000.0
    # >= 3 record tiền-đăng-nhập: register + duyệt ẩn danh x2 (vào anon block)
    r = engine.process_event(ev(t, "POST", "/api/auth/v1/register", 201, lsid=lsid), "full")
    assert r["reason"] == "anonymous"
    engine.process_event(ev(t + 4, "GET", "/api/products", 200, lsid=lsid), "full")
    engine.process_event(ev(t + 9, "GET", "/api/products/:id", 200, lsid=lsid), "full")
    # login danh nghĩa (auth_lifecycle): stitch khối ẩn danh, KHÔNG vào
    # behavioral, KHÔNG tăng bộ đếm authenticated.
    r = engine.process_event(ev(t + 15, "POST", "/api/auth/v1/login", 200,
                                auth=True, user_id=uid, lsid=lsid), "full")
    assert r["reason"] == "login", r
    sess = engine.open_auth[uid]
    check("sau login: behavioral gồm 3 record tiền-đăng-nhập đã stitch",
          len(sess.behavioral) == 3, f"len={len(sess.behavioral)}")
    check("sau login: n_auth_behavioral == 0 (tiền-đăng-nhập không đếm)",
          sess.n_auth_behavioral == 0, f"n_auth={sess.n_auth_behavioral}")
    # 1 record authenticated không thuộc tập chấm -> n_auth = 1
    engine.process_event(ev(t + 21, "GET", "/api/users/myprofile", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    # request thuộc tập chấm khi đoạn authenticated mới có 2 record
    r = engine.process_event(ev(t + 28, "POST", "/api/cart/items", 200,
                                auth=True, user_id=uid, lsid=lsid), "full")
    check("đoạn authenticated < 3 + request tập chấm -> insufficient_data",
          r.get("scored") is False and r.get("reason") == "insufficient_data",
          f"reason={r.get('reason')}")
    check("insufficient_data: không có quyết định chấm (không s1/level)",
          "s1" not in r and "level" not in r)
    check("insufficient_data: response báo n_auth_behavioral == 2",
          r.get("n_auth_behavioral") == 2, f"n_auth={r.get('n_auth_behavioral')}")
    check("chưa cửa sổ nào được chấm (counters.scored == 0 cho phiên này)",
          engine.counters["scored"] == 0)
    check("cửa sổ insufficient_data KHÔNG tính là cửa sổ được chấm",
          sess.has_scored_window is False)
    # thêm 1 record authenticated (không thuộc tập chấm) -> n_auth = 3
    engine.process_event(ev(t + 35, "GET", "/api/products", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    # request thuộc tập chấm tiếp theo -> phải được chấm thật
    r = engine.process_event(ev(t + 44, "POST", "/api/cart/items", 200,
                                auth=True, user_id=uid, lsid=lsid), "full")
    check("đủ 3 record authenticated -> được chấm (scored, có s1/s2/quyết định)",
          r.get("scored") is True and r.get("s1") is not None
          and r.get("s2") is not None and r.get("decision") in ("SAFE", "WARN", "BLOCK"),
          f"decision={r.get('decision')} s1={r.get('s1')} s2={r.get('s2')}")
    win_keys = [rec["key"] for rec in sess.behavioral[-20:]]
    check("cửa sổ vẫn chứa ngữ cảnh tiền-đăng-nhập (register + duyệt ẩn danh)",
          win_keys[0] == "POST /api/auth/v1/register"
          and "GET /api/products" in win_keys
          and "GET /api/products/:id" in win_keys,
          f"window[:3]={win_keys[:3]}")
    check("sau lần chấm đầu: has_scored_window == True",
          sess.has_scored_window is True)
    return uid, lsid


# ---------------------------------------------------------------------------
# T1b — ca (iii) HC1b: record KHÔNG-token rơi vào phiên owner đang mở
# (Phụ lục A SPEC hiệu chuẩn; bằng chứng logs/hc4_diagnosis.md §3)
# ---------------------------------------------------------------------------
def test_case_iii_owner_anon_counts(engine):
    print("T1b: ca (iii) — record không-token giữa phiên owner đang mở ĐẾM (HC1b)")
    uid, lsid = "user-hc1b-t1b", "lsid-hc1b-t1b"
    t = 1_700_050_000.0
    # register tiền-đăng-nhập -> anon block (chưa có phiên)
    engine.process_event(ev(t, "POST", "/api/auth/v1/register", 201, lsid=lsid), "full")
    # login: tạo phiên + absorb khối tiền-đăng-nhập (KHÔNG đếm)
    r = engine.process_event(ev(t + 7, "POST", "/api/auth/v1/login", 200,
                                auth=True, user_id=uid, lsid=lsid), "full")
    assert r["reason"] == "login", r
    sess = engine.open_auth[uid]
    check("sau login+absorb: n_auth_behavioral == 0 (khối absorb không đếm)",
          sess.n_auth_behavioral == 0, f"n_auth={sess.n_auth_behavioral}")
    # 1 record authenticated có token -> n_auth = 1
    engine.process_event(ev(t + 14, "GET", "/api/products", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    check("record có token: n_auth_behavioral == 1",
          sess.n_auth_behavioral == 1, f"n_auth={sess.n_auth_behavioral}")
    # record KHÔNG kèm token, cùng lsid, phiên owner đang mở -> append vào
    # phiên owner và PHẢI đếm (converter gắn segment "authenticated",
    # converter_v4.py:845). process_event vẫn trả reason=anonymous cho
    # chính record đó (không đổi định tuyến/chấm tại record ẩn danh).
    r = engine.process_event(ev(t + 21, "GET", "/api/products", 200,
                                auth=False, user_id=None, lsid=lsid), "full")
    check("record không-token: vẫn trả anonymous (định tuyến không đổi)",
          r.get("reason") == "anonymous", f"reason={r.get('reason')}")
    check("record không-token vào phiên owner: n_auth_behavioral == 2",
          sess.n_auth_behavioral == 2, f"n_auth={sess.n_auth_behavioral}")
    check("record không-token vào phiên owner: behavioral đã append (len=3)",
          len(sess.behavioral) == 3, f"len={len(sess.behavioral)}")
    # đối chứng âm: record ẩn danh ở lsid KHÁC (không owner) -> vào anon
    # block, bộ đếm của phiên không đổi
    engine.process_event(ev(t + 24, "GET", "/api/products", 200,
                            auth=False, user_id=None, lsid="lsid-hc1b-other"), "full")
    check("record ẩn danh không-owner (lsid khác): n_auth không đổi (== 2)",
          sess.n_auth_behavioral == 2, f"n_auth={sess.n_auth_behavioral}")
    # request thuộc tập chấm có token: n_auth = 3 -> KHỚP converter
    # (auth_prefix = 3, sinh cửa sổ tại request này) — engine phải chấm,
    # không còn insufficient_data như trước HC1b.
    scored_before = engine.counters["scored"]
    r = engine.process_event(ev(t + 29, "POST", "/api/cart/items", 200,
                                auth=True, user_id=uid, lsid=lsid), "full")
    check("tại cart: n_auth_behavioral == 3 (bằng phía converter)",
          sess.n_auth_behavioral == 3, f"n_auth={sess.n_auth_behavioral}")
    check("tại cart: được chấm (scored) thay vì insufficient_data — khớp converter",
          r.get("scored") is True and r.get("s1") is not None
          and r.get("decision") in ("SAFE", "WARN", "BLOCK"),
          f"reason={r.get('reason')} decision={r.get('decision')} "
          f"s1={r.get('s1')} s2={r.get('s2')}")
    check("tại cart: counters.scored tăng đúng 1 cho phiên này",
          engine.counters["scored"] == scored_before + 1)
    # bộ đếm sau ca (iii) vẫn qua được snapshot nguyên vẹn
    snap = engine.snapshot()
    entry = next(s for s in snap["sessions"] if s["principal"] == uid)
    check("snapshot sau ca (iii): n_auth_behavioral == 3",
          entry.get("n_auth_behavioral") == 3, f"{entry.get('n_auth_behavioral')}")


# ---------------------------------------------------------------------------
# T2 — snapshot / restore
# ---------------------------------------------------------------------------
def test_snapshot_restore(engine_factory):
    print("T2: snapshot/restore (trường mới + snapshot cũ)")
    engine = engine_factory()
    uid, lsid = "user-hc1-t2", "lsid-hc1-t2"
    t = 1_700_100_000.0
    engine.process_event(ev(t, "POST", "/api/auth/v1/register", 201, lsid=lsid), "full")
    engine.process_event(ev(t + 5, "POST", "/api/auth/v1/login", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    engine.process_event(ev(t + 11, "GET", "/api/users/myprofile", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    engine.process_event(ev(t + 18, "GET", "/api/products", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    snap1 = engine.snapshot()
    s1_entry = next(s for s in snap1["sessions"] if s["principal"] == uid)
    check("snapshot ghi n_auth_behavioral == 2",
          s1_entry.get("n_auth_behavioral") == 2, f"{s1_entry.get('n_auth_behavioral')}")
    check("snapshot ghi has_scored_window == False (chưa chấm)",
          s1_entry.get("has_scored_window") is False)
    # chấm cửa sổ đầu thật -> cả hai trường cùng đổi
    engine.process_event(ev(t + 26, "POST", "/api/cart/items", 200,
                            auth=True, user_id=uid, lsid=lsid), "full")
    snap2 = engine.snapshot()
    s2_entry = next(s for s in snap2["sessions"] if s["principal"] == uid)
    check("snapshot sau chấm: n_auth_behavioral == 3, has_scored_window == True",
          s2_entry.get("n_auth_behavioral") == 3
          and s2_entry.get("has_scored_window") is True,
          f"n_auth={s2_entry.get('n_auth_behavioral')} hsw={s2_entry.get('has_scored_window')}")
    # vòng restore vào engine mới: giữ đúng cả hai trường
    engine2 = engine_factory()
    engine2.restore(copy.deepcopy(snap2))
    sess2 = engine2.open_auth[uid]
    check("restore snapshot mới: n_auth_behavioral giữ đúng (3)",
          sess2.n_auth_behavioral == 3, f"{sess2.n_auth_behavioral}")
    check("restore snapshot mới: has_scored_window giữ đúng (True)",
          sess2.has_scored_window is True)
    check("restore snapshot mới: behavioral giữ nguyên độ dài",
          len(sess2.behavioral) == len(s2_entry["behavioral"]))

    # snapshot định dạng CŨ: xoá 2 trường mới -> nạp không lỗi, mặc định an toàn
    old = copy.deepcopy(snap2)
    for s in old["sessions"]:
        s.pop("n_auth_behavioral", None)
        s.pop("has_scored_window", None)
    engine3 = engine_factory()
    try:
        engine3.restore(old)
        restored_ok = True
    except Exception as e:  # noqa: BLE001
        restored_ok = False
        print(f"    restore cũ lỗi: {e!r}")
    check("restore snapshot cũ (thiếu 2 trường) không lỗi", restored_ok)
    if restored_ok:
        sess3 = engine3.open_auth[uid]
        check("snapshot cũ: n_auth_behavioral suy về 0 (mặc định an toàn)",
              sess3.n_auth_behavioral == 0, f"{sess3.n_auth_behavioral}")
        expected_hsw = bool(s2_entry["watched"] or s2_entry["terminated"]
                            or s2_entry["streak"] > 0)
        check("snapshot cũ: has_scored_window suy từ watched/terminated/streak",
              sess3.has_scored_window == expected_hsw,
              f"hsw={sess3.has_scored_window} expected={expected_hsw}")

    # snapshot cũ thủ công: phiên chưa từng chấm + behavioral >= 3 ->
    # hành vi an toàn = request tập chấm vẫn insufficient_data sau restore
    old_manual = {"version": 1, "anon_blocks": [], "sessions": [{
        "session_id": "ses_oldmanual", "principal": "user-hc1-old",
        "behavioral": [
            {"unix": t + i * 5, "method": "GET", "endpoint": "/api/products",
             "status": 200, "ip": "127.0.0.1", "ua": "hc1-test/1.0",
             "key": "GET /api/products", "ep_id": 21} for i in range(5)],
        "last_behavioral_unix": t + 20, "owned_lsids": ["lsid-hc1-old"],
        "watched": False, "streak": 0, "terminated": False,
        "created_unix": t}]}
    engine4 = engine_factory()
    engine4.restore(copy.deepcopy(old_manual))
    sess4 = engine4.open_auth["user-hc1-old"]
    check("snapshot cũ (chưa watched/streak/terminated): has_scored_window == False",
          sess4.has_scored_window is False)
    r = engine4.process_event(ev(t + 30, "POST", "/api/cart/items", 200,
                                 auth=True, user_id="user-hc1-old",
                                 lsid="lsid-hc1-old"), "full")
    check("snapshot cũ: behavioral>=3 nhưng n_auth=0+1 < 3 -> insufficient_data",
          r.get("scored") is False and r.get("reason") == "insufficient_data",
          f"reason={r.get('reason')} n_auth={r.get('n_auth_behavioral')}")


# ---------------------------------------------------------------------------
# T3 — tương thích ngược: replay j1/j2 với config v4.1 nguyên trạng
# ---------------------------------------------------------------------------
# Số chính xác tính lại độc lập: qa_l2_model_stat.md §2 (khớp số ghi sống
# trong sai số làm tròn của số đã ghi: j1 0.8824/6.81, j2 0.9849/6.28).
JOURNEYS = {
    "j1": ("ses_6bb6e88bc617", 0.8823550047, 6.8098597560, 0.8824, 6.81),
    "j2": ("ses_7fa575c32a2e", 0.9848573433, 6.2847785950, 0.9849, 6.28),
}


def test_backward_compat_journeys(engine, scoring_ids):
    print("T3: tương thích ngược — replay j1/j2 (config v4.1, không tham số mới)")
    th_full = engine.thresholds["full"]
    check("precondition: thresholds full không có t2_high_first/M_first",
          "t2_high_first" not in th_full and "M_first" not in th_full)
    snap = json.loads(SNAPSHOT_0715.read_text())
    sessions = {s["session_id"]: s for s in snap["sessions"]}
    for name, (sid, ref_s1, ref_s2, live_s1, live_s2) in JOURNEYS.items():
        beh = sessions[sid]["behavioral"]
        idx = next(i for i, r in enumerate(beh)
                   if r["ep_id"] in scoring_ids and i + 1 >= 3)
        win = beh[: idx + 1]
        sess = _Session(sessions[sid]["principal"], win[0]["unix"])
        sess.behavioral = [dict(r) for r in win]
        flags = []
        s1, s2, called = engine._score_window(sess, "full", flags)
        level = engine._combine(sess, s1, s2, "full")
        d1, d2 = abs(s1 - ref_s1), abs(s2 - ref_s2)
        check(f"{name}: Δs1 <= 1e-06 so với số tính lại độc lập",
              d1 <= 1e-06, f"s1={s1:.10f} Δ={d1:.2e}")
        check(f"{name}: Δs2 <= 1e-03 so với số tính lại độc lập",
              d2 <= 1e-03, f"s2={s2:.10f} Δ={d2:.2e}")
        check(f"{name}: khớp số đã ghi sống ở độ chính xác đã ghi",
              round(s1, 4) == live_s1 and round(s2, 2) == live_s2,
              f"round=({round(s1, 4)}, {round(s2, 2)}) vs ({live_s1}, {live_s2})")
        check(f"{name}: quyết định BLOCK ở cửa sổ đầu như đã ghi sống",
              level == 2 and sess.terminated is True, f"level={level}")


# ---------------------------------------------------------------------------
# T4 — tham số cửa sổ đầu: _combine (luật) + process_event (tích hợp, stub điểm)
# ---------------------------------------------------------------------------
def make_engine(thresholds, endpoint_map, scoring, sensitive, admin,
                tier1=None, tier2=None):
    return CascadeEngine(tier1, tier2, thresholds, endpoint_map,
                         scoring, sensitive, admin)


def test_first_window_params(base_thresholds, maps):
    print("T4: tham số cửa sổ đầu (ADR-HC-02/03)")
    endpoint_map, scoring, sensitive, admin = maps
    full = dict(base_thresholds["full"])
    t2_high = full["t2_high"]

    def fresh_sess():
        return _Session("user-hc1-t4", 1_700_200_000.0)

    # --- _combine, ca t2_high_first ---
    th_a = {"full": dict(full, t2_high_first=7.0)}
    eng_a = make_engine(th_a, endpoint_map, scoring, sensitive, admin)
    s2_mid = (t2_high + 7.0) / 2.0
    check("precondition: s2 thử nằm giữa t2_high và t2_high_first",
          t2_high < s2_mid < 7.0, f"s2={s2_mid:.4f}")
    sess = fresh_sess()
    lvl1 = eng_a._combine(sess, 0.5, s2_mid, "full")
    check("t2_high_first: cửa sổ đầu s2 ở giữa -> không BLOCK (WARN theo dải streak)",
          lvl1 == 1 and sess.terminated is False, f"level={lvl1}")
    lvl2 = eng_a._combine(sess, 0.5, s2_mid, "full")
    check("t2_high_first: cửa sổ thứ hai s2 tương tự -> BLOCK theo t2_high thường",
          lvl2 == 2 and sess.terminated is True, f"level={lvl2}")

    # --- _combine, ca M_first=2 (không t2_high_first) ---
    th_b = {"full": dict(full, M_first=2)}
    eng_b = make_engine(th_b, endpoint_map, scoring, sensitive, admin)
    sess = fresh_sess()
    lvl1 = eng_b._combine(sess, 0.5, 6.0, "full")  # 6.0 >= t2_high
    check("M_first=2: cửa sổ đầu s2 >= t2_high -> không BLOCK ngay (WARN, streak=1)",
          lvl1 == 1 and sess.terminated is False and sess.streak == 1,
          f"level={lvl1} streak={sess.streak}")
    lvl2 = eng_b._combine(sess, 0.5, 6.0, "full")
    check("M_first=2: cửa sổ thứ hai s2 >= t2_high -> BLOCK",
          lvl2 == 2 and sess.terminated is True, f"level={lvl2}")
    # đối chứng: không M_first -> BLOCK ngay cửa sổ đầu (hành vi v4.1)
    eng_c = make_engine({"full": dict(full)}, endpoint_map, scoring, sensitive, admin)
    sess = fresh_sess()
    lvl = eng_c._combine(sess, 0.5, 6.0, "full")
    check("đối chứng không tham số mới: s2 >= t2_high cửa sổ đầu -> BLOCK ngay",
          lvl == 2 and sess.terminated is True)
    # đường s1 >= th_hi KHÔNG đổi kể cả khi có M_first ở cửa sổ đầu
    sess = fresh_sess()
    lvl = eng_b._combine(sess, full["th_hi"] + 0.0005, None, "full")
    check("M_first=2: đường s1 >= th_hi ở cửa sổ đầu vẫn BLOCK ngay",
          lvl == 2 and sess.terminated is True)

    # --- process_event tích hợp (stub _score_window để cố định s1/s2) ---
    def run_stubbed(extra_th):
        eng = make_engine({"full": dict(full, **extra_th)},
                          endpoint_map, scoring, sensitive, admin)
        eng._score_window = lambda sess_, mode, flags: (0.5, 6.0, True)
        uid, lsid = "user-hc1-stub", "lsid-hc1-stub"
        t = 1_700_300_000.0
        eng.process_event(ev(t, "POST", "/api/auth/v1/login", 200,
                             auth=True, user_id=uid, lsid=lsid), "full")
        eng.process_event(ev(t + 3, "GET", "/api/users/myprofile", 200,
                             auth=True, user_id=uid, lsid=lsid), "full")
        eng.process_event(ev(t + 7, "GET", "/api/products", 200,
                             auth=True, user_id=uid, lsid=lsid), "full")
        w1 = eng.process_event(ev(t + 12, "POST", "/api/cart/items", 200,
                                  auth=True, user_id=uid, lsid=lsid), "full")
        w2 = eng.process_event(ev(t + 19, "POST", "/api/cart/items", 200,
                                  auth=True, user_id=uid, lsid=lsid), "full")
        return w1, w2

    w1, w2 = run_stubbed({"t2_high_first": 7.0})
    check("tích hợp t2_high_first: cửa sổ đầu WARN, cửa sổ hai BLOCK",
          w1.get("decision") == "WARN" and w2.get("decision") == "BLOCK",
          f"w1={w1.get('decision')} w2={w2.get('decision')}")
    w1, w2 = run_stubbed({"M_first": 2})
    check("tích hợp M_first=2: cửa sổ đầu WARN, cửa sổ hai BLOCK",
          w1.get("decision") == "WARN" and w2.get("decision") == "BLOCK",
          f"w1={w1.get('decision')} w2={w2.get('decision')}")
    w1, _ = run_stubbed({})
    check("tích hợp không tham số mới: cửa sổ đầu BLOCK ngay (v4.1)",
          w1.get("decision") == "BLOCK", f"w1={w1.get('decision')}")


def main():
    _, thresholds = load_thresholds()
    maps = load_maps()
    endpoint_map, scoring, sensitive, admin = maps
    print("[hc1] nạp artifact cascade_v4.1 (models) ...")
    tier1 = loaders.load_tier1(MODELS)
    tier2 = loaders.load_tier2(MODELS)

    def factory():
        return CascadeEngine(tier1, tier2, copy.deepcopy(thresholds),
                             endpoint_map, scoring, sensitive, admin)

    engine = factory()
    test_min_req_alignment(engine)
    test_case_iii_owner_anon_counts(factory())
    test_snapshot_restore(factory)
    test_backward_compat_journeys(factory(), scoring)
    test_first_window_params(thresholds, maps)

    print(f"[hc1] KẾT LUẬN: {'PASS' if not FAILURES else 'FAIL ' + str(FAILURES)}")
    return 0 if not FAILURES else 1


if __name__ == "__main__":
    sys.exit(main())
