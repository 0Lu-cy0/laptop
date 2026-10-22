#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
app.py — cascade-service: sidecar chấm điểm cascade v4.1 (YC4).

- stdlib http.server ĐƠN LUỒNG (ADR D1/D2: serialize theo thứ tự đến — A3).
- POST /v1/event : nhận {event: {...15 trường...}} -> quyết định chấm.
- POST /v1/session/close : handoff noi bo Node->sidecar (SPEC v1.2 Đ7(b),
  ADR-YC4-06 + ND-1=(ii)): dong phien engine cua user sau step-up verify
  thanh cong (reason=stepup_ok) hoac khi phien bi huy (session_terminated).
  Bat buoc header X-Cascade-Internal-Secret khop CASCADE_INTERNAL_SECRET;
  thieu/sai -> 403 + log cascade_session_close_forbidden, khong dong phien nao.
- GET  /v1/health: trạng thái + hash + counters (FV-3: unk/not_found counters).
- Khởi động: xác thực sha256 4 artifact với freeze_manifest_v4.json (FV-1/D4);
  lệch -> exit 1 + stderr "cascade_hash_mismatch". Kiểm tra phiên bản
  torch/sklearn/numpy/python khớp manifest; mode phải là full/saving.
- Snapshot snapshot_windows.jsonl mỗi 60s + flush khi SIGTERM (V-4/D2);
  khởi động nạp lại snapshot nếu có.
- Sidecar KHÔNG chạm Redis/MySQL (mọi IO do middleware Node thực hiện).

Biến môi trường:
  CASCADE_MODE  full|saving (mặc định full)
  CASCADE_PORT  cổng lắng nghe (mặc định 3053)
  CASCADE_HOST  địa chỉ bind (mặc định 127.0.0.1)
  CASCADE_INTERNAL_SECRET  bí mật dùng chung cho handoff /v1/session/close
                           (chỉ ghi TÊN biến ở đây — giá trị chỉ nằm trong .env;
                           trống/chưa cấu hình -> TỪ CHỐI KHỞI ĐỘNG, fail-closed Đ7)
"""
import hashlib
import hmac
import json
import os
import signal
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import numpy as np
import sklearn
import torch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from loaders import load_tier1, load_tier2  # noqa: E402
from engine_v4 import (  # noqa: E402
    MODEL_VERSION, CascadeEngine, canonical_pair,
)

MODELS_DIR = HERE / "models"
MANIFEST_NAME = "freeze_manifest_v4.json"
SNAPSHOT_NAME = "snapshot_windows.jsonl"
SNAPSHOT_INTERVAL_S = 60

START_TIME = time.time()
ENGINE = None
MODE = "full"
HASHES_OK = False
EXPECTED_HASHES = {}
# Đ7(b): bí mật handoff — đọc MỘT LẦN lúc khởi động trong main(); handler chỉ
# so sánh với giá trị này. Không bao giờ ghi giá trị vào log/response.
INTERNAL_SECRET = ""
SESSION_CLOSE_REASONS = ("stepup_ok", "session_terminated")


def log_stderr(msg):
    sys.stderr.write(f"[cascade-service] {msg}\n")
    sys.stderr.flush()


def sha256_of_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def fail_start(reason):
    log_stderr(reason)
    sys.exit(1)


def verify_hashes():
    """FV-1: xác thực sha256 4 artifact với freeze manifest. Lệch -> exit 1."""
    global HASHES_OK, EXPECTED_HASHES
    manifest_path = MODELS_DIR / MANIFEST_NAME
    if not manifest_path.exists():
        fail_start(f"cascade_hash_mismatch: thiếu {MANIFEST_NAME}")
    with open(manifest_path) as f:
        manifest = json.load(f)
    EXPECTED_HASHES = dict(manifest.get("files", {}))
    for name, expected in EXPECTED_HASHES.items():
        p = MODELS_DIR / name
        if not p.exists():
            fail_start(f"cascade_hash_mismatch: thiếu file {name} "
                       f"(kỳ vọng sha256 {expected})")
        actual = sha256_of_file(p)
        if actual != expected:
            fail_start(f"cascade_hash_mismatch: {name} lệch hash "
                       f"(kỳ vọng {expected}, thực tế {actual})")
    HASHES_OK = True
    log_stderr(f"hash OK: {len(EXPECTED_HASHES)} file artifact khớp manifest "
               f"(artifact_version={manifest.get('artifact_version')})")
    return manifest


def check_versions(manifest):
    """FV-1(b): phiên bản torch/sklearn/numpy/python phải khớp manifest."""
    want = manifest.get("versions", {})
    problems = []

    def base(v):
        return str(v).split("+")[0]

    if base(torch.__version__) != base(want.get("torch", "")):
        problems.append(f"torch: có {torch.__version__}, cần {want.get('torch')}")
    if sklearn.__version__ != want.get("sklearn"):
        problems.append(f"sklearn: có {sklearn.__version__}, "
                        f"cần {want.get('sklearn')}")
    if np.__version__ != want.get("numpy"):
        problems.append(f"numpy: có {np.__version__}, cần {want.get('numpy')}")
    py = f"{sys.version_info.major}.{sys.version_info.minor}"
    want_py = ".".join(str(want.get("python", "")).split(".")[:2])
    if py != want_py:
        problems.append(f"python: có {py}, cần {want_py}")
    if problems:
        fail_start("phiên bản lệch manifest, từ chối khởi động: "
                   + "; ".join(problems))
    log_stderr(f"versions OK: python {py}, torch {torch.__version__}, "
               f"sklearn {sklearn.__version__}, numpy {np.__version__}")


def parse_thresholds(raw):
    """cascade_config.json: th_lo của full ghi chuỗi "-inf" (quy ước §1.6.4)."""
    out = {}
    for mode, th in raw.items():
        t = dict(th)
        if isinstance(t.get("th_lo"), str):
            t["th_lo"] = float(t["th_lo"])  # "-inf" -> -inf
        t["M"] = int(t["M"])
        out[mode] = t
    return out


def build_engine():
    tier1_pkg = load_tier1(MODELS_DIR)
    tier2 = load_tier2(MODELS_DIR)
    with open(MODELS_DIR / "cascade_config.json") as f:
        cfg = json.load(f)
    thresholds = parse_thresholds(cfg["thresholds"])
    with open(MODELS_DIR / "endpoint_map.json") as f:
        em = json.load(f)
    endpoint_map = {f"{m} {t}": i for (m, t), i in
                    zip(em["endpoint_map_pairs"], em["endpoint_map_ids"])} \
        if "endpoint_map_pairs" in em else None
    if endpoint_map is None:
        # endpoint_map_v4.json: {"endpoint_map": {"METHOD template": id}, ...}
        raw_map = em.get("endpoint_map", {})
        endpoint_map = {str(k): int(v) for k, v in raw_map.items()}
    scoring_ids = em.get("scoring_set_w2_ids") or em.get("scoring_set_ids") or []
    sensitive_pairs = {"%s %s" % (m, t) for m, t in em.get("sensitive_set", [])}
    admin_pairs = {"%s %s" % (m, t) for m, t in em.get("admin_set", [])}
    engine = CascadeEngine(tier1_pkg, tier2, thresholds, endpoint_map,
                           scoring_ids, sensitive_pairs, admin_pairs)
    log_stderr(f"engine OK: {len(endpoint_map)} endpoint, "
               f"{len(scoring_ids)} scoring ids, {len(sensitive_pairs)} sensitive, "
               f"{len(admin_pairs)} admin pairs; thresholds modes={sorted(thresholds)}")
    return engine


# ---------------------------------------------------------------------------
# HTTP
# ---------------------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "cascade-service/1.0"

    def _send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/v1/health":
            self._send_json(200, {
                "status": "ok" if ENGINE is not None else "starting",
                "models_loaded": ENGINE is not None,
                "hashes_ok": HASHES_OK,
                "expected_hashes": EXPECTED_HASHES,
                "mode": MODE,
                "model_version": MODEL_VERSION,
                "artifact_version": "cascade_v4.2-cal",
                "versions": {
                    "python": f"{sys.version_info.major}."
                              f"{sys.version_info.minor}."
                              f"{sys.version_info.micro}",
                    "sklearn": sklearn.__version__,
                    "torch": torch.__version__,
                    "numpy": np.__version__,
                },
                "counters": dict(ENGINE.counters) if ENGINE else {},
                "uptime_s": round(time.time() - START_TIME, 1),
            })
        else:
            self._send_json(404, {"error": "not found", "code": "NOT_FOUND",
                                  "retryable": False})

    def _handle_session_close(self):
        """Đ7(b): đóng mọi phiên engine đang mở của user qua _close_session.

        Bảo mật (SPEC §1.3 S9-Đ7, đủ 4 mục): chỉ loopback (bind mặc định);
        header X-Cascade-Internal-Secret phải khớp CASCADE_INTERNAL_SECRET
        (so sánh hằng-thời-gian hmac.compare_digest); thiếu/sai -> 403 +
        log cascade_session_close_forbidden (KHÔNG log giá trị bí mật).
        Body sai (thiếu user_id / reason ngoài {stepup_ok, session_terminated}
        / JSON không hợp lệ) -> 400 BAD_EVENT, không đóng phiên nào.
        User không có phiên mở -> 200 no-op. Đóng thật -> ghi snapshot ngay
        (FV-H5: bịt cửa sổ hồi sinh latch qua snapshot 60s).
        """
        provided = self.headers.get("X-Cascade-Internal-Secret")
        if (not INTERNAL_SECRET or not provided
                or not hmac.compare_digest(provided.encode("utf-8"),
                                           INTERNAL_SECRET.encode("utf-8"))):
            why = "missing_secret" if not provided else "wrong_secret"
            log_stderr(f"cascade_session_close_forbidden reason={why}")
            self._send_json(403, {"error": "forbidden", "code": "FORBIDDEN",
                                  "retryable": False})
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if length <= 0 or length > 1 << 20:
            self._send_json(400, {"error": "độ dài body không hợp lệ",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as e:
            self._send_json(400, {"error": f"JSON không hợp lệ: {e}",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        if not isinstance(body, dict):
            self._send_json(400, {"error": "body phải là JSON object",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        user_id = body.get("user_id")
        reason = body.get("reason")
        if not isinstance(user_id, str) or not user_id.strip():
            self._send_json(400, {"error": "thiếu user_id",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        if reason not in SESSION_CLOSE_REASONS:
            self._send_json(400, {"error": "reason không hợp lệ",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        if ENGINE is None:
            self._send_json(500, {"error": "engine chưa sẵn sàng",
                                  "code": "MODEL_ERROR", "retryable": True})
            return
        # Đóng qua cơ chế hiện có của engine (_close_session: gỡ open_auth,
        # gỡ lsid_owner, tăng counters["sessions_closed"]) — CẤM gán
        # terminated=False tại chỗ trên object phiên đang sống (SPEC Đ7).
        targets = [sess for key, sess in list(ENGINE.open_auth.items())
                   if str(key) == user_id or str(sess.principal) == user_id]
        for sess in targets:
            ENGINE._close_session(sess, reason)
        closed = len(targets)
        if closed > 0:
            log_stderr(f"cascade_session_closed user_id={user_id} "
                       f"reason={reason} closed={closed}")
            write_snapshot()  # FV-H5: snapshot ngay sau mỗi lần đóng thật
        # SPEC §1.4: closed là boolean (false = no-op hợp lệ); closed_count
        # mang số phiên đã đóng (bổ sung, không thay trường quy phạm).
        self._send_json(200, {"closed": closed > 0, "closed_count": closed,
                              "noop": closed == 0, "user_id": user_id,
                              "reason": reason})

    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/v1/session/close":
            self._handle_session_close()
            return
        if path != "/v1/event":
            self._send_json(404, {"error": "not found", "code": "NOT_FOUND",
                                  "retryable": False})
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if length <= 0 or length > 1 << 20:
            self._send_json(400, {"error": "độ dài body không hợp lệ",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as e:
            self._send_json(400, {"error": f"JSON không hợp lệ: {e}",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        event = body.get("event") if isinstance(body, dict) else None
        if event is None and isinstance(body, dict) and "method" in body:
            event = body  # chấp nhận event trần (ghi nhận, không từ chối)
        if not isinstance(event, dict):
            self._send_json(400, {"error": "thiếu object event",
                                  "code": "BAD_EVENT", "retryable": False})
            return
        try:
            result = ENGINE.process_event(event, MODE)
        except Exception as e:  # fail-open ở runtime (D3): không bao giờ crash
            log_stderr(f"MODEL_ERROR khi chấm: {type(e).__name__}: {e}")
            self._send_json(200, {"scored": True, "decision": "ERROR",
                                  "error": f"{type(e).__name__}: {e}",
                                  "code": "MODEL_ERROR", "retryable": True,
                                  "model_version": MODEL_VERSION})
            return
        code = 400 if result.get("code") == "BAD_EVENT" else 200
        self._send_json(code, result)

    def log_message(self, fmt, *args):  # giữ log gọn, không spam access log
        if os.environ.get("CASCADE_ACCESS_LOG") == "1":
            sys.stderr.write(f"[cascade-service] {self.address_string()} "
                             f"{fmt % args}\n")


# ---------------------------------------------------------------------------
# Snapshot (V-4 / D2)
# ---------------------------------------------------------------------------
def write_snapshot():
    if ENGINE is None:
        return
    tmp = MODELS_DIR.parent / (SNAPSHOT_NAME + ".tmp")
    try:
        with open(tmp, "w") as f:
            snap = ENGINE.snapshot()
            snap["saved_at"] = time.time()
            json.dump(snap, f, ensure_ascii=False)
        os.replace(tmp, MODELS_DIR.parent / SNAPSHOT_NAME)
    except OSError as e:
        log_stderr(f"snapshot lỗi: {e}")


def load_snapshot():
    p = MODELS_DIR.parent / SNAPSHOT_NAME
    if not p.exists():
        return
    try:
        with open(p) as f:
            data = json.load(f)
        ENGINE.restore(data)
        log_stderr(f"nạp snapshot: {len(data.get('sessions', []))} phiên, "
                   f"{len(data.get('anon_blocks', []))} khối ẩn danh")
    except (OSError, ValueError, json.JSONDecodeError) as e:
        log_stderr(f"bỏ qua snapshot hỏng ({e}), khởi động trắng")


def snapshot_loop(stop_event):
    while not stop_event.wait(SNAPSHOT_INTERVAL_S):
        write_snapshot()


def main():
    global ENGINE, MODE, INTERNAL_SECRET
    # Đ7(b) bảo mật mục 2: bí mật handoff đọc MỘT LẦN lúc khởi động; trống/
    # chưa cấu hình -> TỪ CHỐI KHỞI ĐỘNG (fail-closed cho handoff: thà không
    # có handoff còn hơn handoff không bí mật). Không in giá trị bí mật.
    INTERNAL_SECRET = os.environ.get("CASCADE_INTERNAL_SECRET", "")
    if not INTERNAL_SECRET:
        fail_start("cascade_internal_secret_missing: CASCADE_INTERNAL_SECRET "
                   "chưa cấu hình — từ chối khởi động (fail-closed cho "
                   "handoff /v1/session/close)")
    MODE = os.environ.get("CASCADE_MODE", "full").strip().lower()
    if MODE not in ("full", "saving"):
        fail_start(f"CASCADE_MODE không hợp lệ: {MODE!r} (chỉ full|saving)")
    host = os.environ.get("CASCADE_HOST", "127.0.0.1")
    port = int(os.environ.get("CASCADE_PORT", "3053"))

    manifest = verify_hashes()   # FV-1: lệch -> exit 1
    check_versions(manifest)     # torch/sklearn lệch -> exit 1
    ENGINE = build_engine()
    load_snapshot()

    stop_event = threading.Event()

    def on_term(signum, _frame):
        log_stderr(f"nhận SIG {signum}: flush snapshot rồi thoát")
        write_snapshot()
        stop_event.set()
        # HTTPServer.serve_forever trong main thread; shutdown từ handler
        threading.Thread(target=server.shutdown, daemon=True).start()

    server = HTTPServer((host, port), Handler)
    signal.signal(signal.SIGTERM, on_term)
    signal.signal(signal.SIGINT, on_term)
    threading.Thread(target=snapshot_loop, args=(stop_event,),
                     daemon=True).start()
    log_stderr(f"cascade-service sẵn sàng tại {host}:{port} "
               f"(mode={MODE}, model={MODEL_VERSION}, đơn luồng)")
    try:
        server.serve_forever()
    finally:
        write_snapshot()
        log_stderr("cascade-service dừng")


if __name__ == "__main__":
    main()
