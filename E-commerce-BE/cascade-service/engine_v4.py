# -*- coding: utf-8 -*-
"""
engine_v4.py — engine chấm cascade v4.1 cho sidecar YC4.

Gồm: trích 8 đặc trưng (port nguyên văn converter_v4.py::compute_features),
mã hoá chuỗi Tier-2, quản lý phiên/cửa sổ online (chuyển thể logic cắt phiên
của converter sang chế độ trực tuyến một lượt), và LUẬT KẾT HỢP CASCADE P9.

LUẬT KẾT HỢP — trích NGUYÊN VĂN từ work/yc3/code/run_p9_calibrate.py
(hàm engine_online_sim — "Đường quyết định trong process_request
(th_hi_verify=False), th_lo=-inf => full"):

    def engine_online_sim(s1v, s2v, starts_, ends_, th_hi, th_lo, t2_low, t2_high, M):
        n_ = len(s1v)
        lvl = np.zeros(n_, dtype=np.int8)
        calls = np.zeros(n_, dtype=bool)
        for i in range(len(starts_)):
            watched = False
            streak = 0
            terminated = False
            for j in range(int(starts_[i]), int(ends_[i])):
                if terminated:
                    break  # engine: phiên đã hủy -> không chấm thêm (trả BLOCK)
                a, b = float(s1v[j]), float(s2v[j])
                if a >= th_hi:
                    lvl[j] = 2
                    terminated = True
                    break
                if watched or a >= th_lo:
                    watched = True
                    calls[j] = True
                    if b >= t2_high:
                        lvl[j] = 2
                        terminated = True
                        break
                    if b >= t2_low:
                        streak += 1
                        lvl[j] = 1
                        if streak >= M:
                            lvl[j] = 2
                            terminated = True
                            break
                    else:
                        streak = 0
                        lvl[j] = 0
                else:
                    lvl[j] = 0
        return lvl, calls

Ánh xạ level: 0 = SAFE, 1 = WARN, 2 = BLOCK.
KHÔNG diễn giải lại, không "cải tiến" — mọi khác biệt so với đoạn trên là bug.
"""
import math
import time
import uuid

import numpy as np

from loaders import (
    PAD_ID, UNK_ID, NOT_FOUND_ID, WINDOW,
    encode_window, tier1_score, tier2_score,
)

MODEL_VERSION = "cascade_v7.0"
SESSION_GAP_SECONDS = 1800
MIN_REQ = 3

LOGIN_KEYS = {"POST /api/auth/v1/login", "POST /api/auth/v1/google"}
LOGOUT_KEY = "POST /api/auth/v1/logout"
REFRESH_KEY = "POST /api/auth/v1/refresh"
EXTERNAL_AGENT_KEYS = {
    "POST /api/payment/momo/callback",
    "POST /api/payment/momo/manual-callback/:orderNumber",
}
# #57: giữ trong chuỗi làm ngữ cảnh, KHÔNG kích hoạt chấm (SPEC §1.2).
MOMO_RETURN_KEY = "GET /api/payment/momo/return"

LEVEL_NAME = {0: "SAFE", 1: "WARN", 2: "BLOCK"}


FEATURE_NAMES = (
    "request_count", "session_duration", "requests_per_second",
    "error_4xx_ratio", "context_drift_score", "sensitive_endpoint_ratio",
    "endpoint_diversity", "interval_cv",
)

# ---------------------------------------------------------------------------
# 8 đặc trưng — port NGUYÊN VĂN converter_v4.py::compute_features
# (thứ tự đúng feature_order; mọi giá trị round(v, 9)).
# ---------------------------------------------------------------------------
def compute_features(ts, endpoints, statuses, ips, uas, pairs,
                     sensitive, sensitive_wild=frozenset()):
    m = len(ts)
    if m == 0:
        return [0.0] * 8
    duration = max(ts[-1] - ts[0], 0.05) if m > 1 else 1.0
    gaps = [b - a for a, b in zip(ts, ts[1:])]
    if len(gaps) > 1:
        mean_gap = math.fsum(gaps) / len(gaps)
        if mean_gap > 0:
            # Độ lệch chuẩn TỔNG THỂ (ddof=0) như numpy std / statistics.pstdev.
            var_gap = math.fsum((g - mean_gap) ** 2 for g in gaps) / len(gaps)
            interval_cv = float(math.sqrt(var_gap) / mean_gap)
        else:
            interval_cv = 0.0
    else:
        interval_cv = 0.0
    n_4xx = sum(1 for s in statuses if s is not None and 400 <= s <= 499)
    n_sens = 0
    for p in pairs:
        if p in sensitive:
            n_sens += 1
        elif sensitive_wild and p.split(" ", 1)[1] in sensitive_wild:
            n_sens += 1
    vals = [
        float(m),
        float(duration),
        m / duration,
        n_4xx / m,
        float((len(set(ips)) - 1) + (len(set(uas)) - 1)),
        n_sens / m,
        len(set(endpoints)) / m,
        interval_cv,
    ]
    return [round(float(v), 9) for v in vals]


def normalize_endpoint(ep):
    """§7.2.5 converter: cắt khoảng trắng; bỏ '/' cuối nếu dài hơn 1 ký tự."""
    ep = (ep or "").strip()
    while len(ep) > 1 and ep.endswith("/"):
        ep = ep[:-1]
    return ep


def canonical_pair(method, endpoint):
    return "%s %s" % ((method or "").strip().upper(),
                      normalize_endpoint(endpoint))


def token_of(key, endpoint, tokens, known_templates):
    """§7.2.7/§3.4.3 converter: khớp cặp -> id; template đã biết -> 124;
    còn lại -> 125."""
    tid = tokens.get(key)
    if tid is not None:
        return tid
    if endpoint in known_templates:
        return UNK_ID
    return NOT_FOUND_ID


# ---------------------------------------------------------------------------
# Trạng thái phiên (online)
# ---------------------------------------------------------------------------
class _Session:
    __slots__ = ("session_id", "principal", "behavioral", "last_behavioral_unix",
                 "owned_lsids", "watched", "streak", "terminated",
                 "created_unix", "end_reason",
                 "n_auth_behavioral", "has_scored_window")

    def __init__(self, principal, now):
        self.session_id = "ses_" + uuid.uuid4().hex[:12]
        self.principal = principal
        self.behavioral = []          # list[dict]: unix, method, endpoint, status, ip, ua, key, ep_id
        self.last_behavioral_unix = None
        self.owned_lsids = set()
        self.watched = False          # trạng thái luật P9
        self.streak = 0
        self.terminated = False
        self.created_unix = now
        self.end_reason = None
        # [HC — ADR-HC-01, tinh chỉnh HC1b theo Phụ lục A của SPEC hiệu
        # chuẩn] Số record hành vi đã append vào phiên KỂ TỪ KHI phiên trở
        # thành đã-xác-thực (sau login/stitch tạo phiên), bất kể record đến
        # có hay không kèm token tin cậy — đúng định nghĩa auth_prefix /
        # segment "authenticated" của converter_v4.py:845,1156-1161 (Đ9:
        # phía train là chuẩn). Tăng tại MỌI điểm append vào một phiên đã
        # tồn tại/đã xác thực: _handle_auth_behavioral và nhánh owner của
        # _handle_anon_behavioral. KHÔNG tăng tại _absorb_block (khối tiền-
        # đăng-nhập chép vào lúc tạo phiên — converter gắn segment
        # "anonymous" tại converter_v4.py:796) và không tăng cho record
        # auth_lifecycle (login/logout không vào chuỗi hành vi). Các record
        # không đếm vẫn nằm trong lát cắt cửa sổ behavioral[-20:] làm ngữ
        # cảnh. Cổng MIN_REQ đọc bộ đếm này.
        self.n_auth_behavioral = 0
        # [HC — ADR-HC-02/03] True sau khi phiên đã có ít nhất một cửa sổ
        # được chấm thật (quyết định SAFE/WARN/BLOCK qua _combine). Cửa sổ
        # bị SKIPPED / insufficient_data / feature_error KHÔNG tính.
        self.has_scored_window = False


class _AnonBlock:
    __slots__ = ("lsid", "behavioral", "last_behavioral_unix", "last_any_unix",
                 "claimed_set", "hard_cut")

    def __init__(self, lsid):
        self.lsid = lsid
        self.behavioral = []
        self.last_behavioral_unix = None
        self.last_any_unix = None
        self.claimed_set = set()
        self.hard_cut = False


class CascadeEngine:
    """Engine online: nhận event -> cập nhật phiên -> (có thể) chấm -> quyết định."""

    def __init__(self, tier1_pkg, tier2, thresholds, endpoint_map,
                 scoring_set_ids, sensitive_pairs, admin_pairs):
        self.tier1 = tier1_pkg
        self.tier2 = tier2
        self.thresholds = thresholds          # {"full": {...}, "saving": {...}}
        self.tokens = dict(endpoint_map)      # "METHOD template" -> id 1..123
        self.known_templates = {k.split(" ", 1)[1] for k in endpoint_map}
        self.scoring_ids = set(scoring_set_ids)
        self.sensitive = set(sensitive_pairs)  # {"METHOD template"} 66 cặp
        self.admin_pairs = set(admin_pairs)    # {"METHOD template"} 41 cặp
        self.open_auth = {}       # user_id -> _Session
        self.anon_blocks = {}     # lsid -> _AnonBlock
        self.lsid_owner = {}      # lsid -> _Session
        self.counters = {
            "events": 0,
            "scored": 0,
            "decisions_safe": 0,
            "decisions_warn": 0,
            "decisions_block": 0,
            "decisions_error": 0,
            "unk_endpoint": 0,        # FV-3: đếm endpoint lạ
            "not_found_endpoint": 0,
            "sessions_opened": 0,
            "sessions_closed": 0,
        }

    # -- tiện ích phiên ----------------------------------------------------
    def _gap(self, sess, t):
        last = sess.last_behavioral_unix
        if last is None:
            return 0.0
        g = t - last
        return 0.0 if g < 0 else g

    def _current(self, sess, t):
        return sess is not None and self._gap(sess, t) <= SESSION_GAP_SECONDS

    def _set_owner(self, lsid, sess):
        prev = self.lsid_owner.get(lsid)
        if prev is not None and prev is not sess:
            prev.owned_lsids.discard(lsid)
        self.lsid_owner[lsid] = sess
        sess.owned_lsids.add(lsid)

    def _close_session(self, sess, reason):
        sess.end_reason = reason
        if self.open_auth.get(sess.principal) is sess:
            del self.open_auth[sess.principal]
        for l in list(sess.owned_lsids):
            if self.lsid_owner.get(l) is sess:
                del self.lsid_owner[l]
        sess.owned_lsids = set()
        self.counters["sessions_closed"] += 1

    def _new_session(self, principal, now):
        sess = _Session(principal, now)
        self.open_auth[principal] = sess
        self.counters["sessions_opened"] += 1
        return sess

    def _stitch_ok(self, block, user_id, t):
        if block.hard_cut:
            return False
        for c in block.claimed_set:
            if c != user_id:
                return False
        if block.last_behavioral_unix is not None:
            if t - block.last_behavioral_unix > SESSION_GAP_SECONDS:
                return False
        return True

    def _absorb_block(self, block, sess):
        # [HC — ADR-HC-01 + HC1b] Đoạn được absorb là khối ẩn danh chép
        # vào lúc tạo phiên/stitch: chỉ vào chuỗi làm ngữ cảnh cửa sổ,
        # KHÔNG tăng sess.n_auth_behavioral — kể cả khi phiên đích đã tồn
        # tại, vì converter gắn segment "anonymous" cho mọi record absorb
        # (converter_v4.py:796), không phụ thuộc thời điểm absorb.
        sess.behavioral.extend(block.behavioral)
        if block.last_behavioral_unix is not None:
            if (sess.last_behavioral_unix is None
                    or block.last_behavioral_unix > sess.last_behavioral_unix):
                sess.last_behavioral_unix = block.last_behavioral_unix
        if self.anon_blocks.get(block.lsid) is block:
            del self.anon_blocks[block.lsid]

    def _close_block_unstitched(self, block):
        if self.anon_blocks.get(block.lsid) is block:
            del self.anon_blocks[block.lsid]

    # -- phân lớp event (mirror converter §2.1) ------------------------------
    def _classify(self, method, endpoint, status, user_trusted):
        key = canonical_pair(method, endpoint)
        if key == REFRESH_KEY:
            return "auth_maintenance", key
        if key in EXTERNAL_AGENT_KEYS:
            return "external_agent", key
        if key in LOGIN_KEYS and 200 <= status <= 299 and user_trusted:
            return "auth_lifecycle", key
        if key == LOGOUT_KEY and 200 <= status <= 299:
            return "logout", key
        return "behavioral", key

    # -- handlers (chuyển thể converter sang online) -------------------------
    def _handle_auth_behavioral(self, rec, t, user_id, lsid):
        sess = self.open_auth.get(user_id)
        if sess is not None and self._gap(sess, t) > SESSION_GAP_SECONDS:
            self._close_session(sess, "inactivity")
            sess = None
        owner = self.lsid_owner.get(lsid)
        if owner is not None and owner is not sess and not self._current(owner, t):
            self._close_session(owner, "inactivity")
            owner = None
        if sess is None:
            sess = self._new_session(user_id, t)
            block = self.anon_blocks.get(lsid)
            if block is not None:
                if self._stitch_ok(block, user_id, t):
                    self._absorb_block(block, sess)
                else:
                    self._close_block_unstitched(block)
        else:
            block = self.anon_blocks.get(lsid)
            if block is not None:
                if self._stitch_ok(block, user_id, t):
                    self._absorb_block(block, sess)
                else:
                    self._close_block_unstitched(block)
        sess.behavioral.append(rec)
        # [HC — ADR-HC-01 + HC1b] Append vào phiên đã xác thực -> tăng bộ
        # đếm đoạn authenticated: record này đến qua đường behavioral có
        # user_trusted (đoạn authenticated theo converter). Điểm tăng còn
        # lại là nhánh owner của _handle_anon_behavioral (record không-
        # token rơi vào phiên owner đang mở — converter cũng gắn segment
        # "authenticated"); _absorb_block (stitch tiền-đăng-nhập) không
        # tăng — xem ghi chú ở _Session.__init__.
        sess.n_auth_behavioral += 1
        sess.last_behavioral_unix = t
        self._set_owner(lsid, sess)
        return sess

    def _handle_anon_behavioral(self, rec, t, lsid, claimed):
        owner = self.lsid_owner.get(lsid)
        if owner is not None and not self._current(owner, t):
            self._close_session(owner, "inactivity")
            owner = None
        if owner is not None:
            owner.behavioral.append(rec)
            # [HC1b — Phụ lục A SPEC hiệu chuẩn] Record không kèm token
            # nhưng rơi vào phiên owner ĐANG MỞ (cùng lsid) được converter
            # gắn segment "authenticated" (converter_v4.py:845) và tính
            # vào auth_prefix (:1156-1161) -> engine cũng phải tăng bộ đếm
            # ở nhánh này, khớp bất biến: mọi append vào phiên đã xác thực
            # đều đếm, bất kể có token hay không. (Nhánh block ở dưới —
            # chưa có phiên — KHÔNG tăng; khối đó nếu được _absorb_block
            # chép vào lúc tạo phiên vẫn không đếm.)
            owner.n_auth_behavioral += 1
            owner.last_behavioral_unix = t
            return None
        block = self.anon_blocks.get(lsid)
        if block is not None:
            ref = (block.last_behavioral_unix if block.last_behavioral_unix is not None
                   else block.last_any_unix)
            if ref is not None and (t - ref) > SESSION_GAP_SECONDS:
                self._close_block_unstitched(block)
                block = None
        if block is None:
            block = _AnonBlock(lsid)
            self.anon_blocks[lsid] = block
        block.behavioral.append(rec)
        block.last_behavioral_unix = t
        block.last_any_unix = t
        if claimed is not None:
            block.claimed_set.add(claimed)
        return block

    def _handle_login(self, t, user_id, lsid):
        owner = self.lsid_owner.get(lsid)
        if owner is not None and not self._current(owner, t):
            self._close_session(owner, "inactivity")
            owner = None
        sess = self.open_auth.get(user_id)
        if sess is not None and self._gap(sess, t) > SESSION_GAP_SECONDS:
            self._close_session(sess, "inactivity")
            sess = None
        if owner is not None and owner.principal != user_id:
            self._close_session(owner, "identity_switch")
            owner = None
        if sess is not None:
            block = self.anon_blocks.get(lsid)
            if block is not None:
                if self._stitch_ok(block, user_id, t):
                    self._absorb_block(block, sess)
                else:
                    self._close_block_unstitched(block)
        else:
            sess = self._new_session(user_id, t)
            block = self.anon_blocks.get(lsid)
            if block is not None:
                if self._stitch_ok(block, user_id, t):
                    self._absorb_block(block, sess)
                else:
                    self._close_block_unstitched(block)
        # login: lưu mốc, KHÔNG vào chuỗi hành vi (converter handle_login)
        sess.last_behavioral_unix = t
        self._set_owner(lsid, sess)
        return sess

    def _handle_logout(self, t, user_id, lsid):
        target = None
        if user_id is not None:
            cand = self.open_auth.get(user_id)
            if cand is not None:
                if self._gap(cand, t) > SESSION_GAP_SECONDS:
                    self._close_session(cand, "inactivity")
                else:
                    target = cand
        if target is None:
            owner = self.lsid_owner.get(lsid)
            if owner is not None:
                if self._current(owner, t):
                    target = owner
                else:
                    self._close_session(owner, "inactivity")
        if target is not None:
            self._close_session(target, "logout")
            return target
        return None  # logout trôi -> gọi ra ngoài xử lý như behavioral

    # -- chấm ---------------------------------------------------------------
    def _score_window(self, sess, mode, flags):
        """Chấm cửa sổ = 20 request hành vi cuối (tối thiểu 3).
        Trả (s1, s2_or_None, tier2_called, features). features là 8 đặc
        trưng thật của cửa sổ, trả kèm để panel admin giải thích lý do
        gắn cờ; không tham gia quyết định ngoài vai trò đầu vào Tier-1."""
        recs = sess.behavioral[-WINDOW:]
        ts = [r["unix"] for r in recs]
        feats = compute_features(
            ts, [r["endpoint"] for r in recs],
            [r["status"] for r in recs], [r["ip"] for r in recs],
            [r["ua"] for r in recs], [r["key"] for r in recs],
            self.sensitive)
        if any(v != v or v in (float("inf"), float("-inf")) for v in feats):
            return None, None, False, feats  # S5(2): NaN/Inf -> ERROR, không suy diễn
        X = np.asarray(feats, dtype=np.float32).reshape(1, 8)
        s1 = float(tier1_score(self.tier1, X)[0])
        th = self.thresholds[mode]
        th_lo = th["th_lo"]
        if not (sess.watched or s1 >= th_lo):
            return s1, None, False, feats
        ep, st, dt, cx, dt_clamped = encode_window(recs, None, WINDOW)
        if dt_clamped:
            flags.append("dt_clamped")
        s2 = float(tier2_score(self.tier2,
                              ep.reshape(1, -1), st.reshape(1, -1),
                              dt.reshape(1, -1), cx.reshape(1, -1))[0])
        return s1, s2, True, feats

    def _combine(self, sess, s1, s2, mode):
        """Luật P9 nguyên văn (xem docstring module). Trả level 0/1/2 và
        cập nhật watched/streak/terminated của phiên.

        [HC — ADR-HC-02/03] Tham số cửa sổ chấm ĐẦU TIÊN (tương thích
        ngược tuyệt đối): thresholds có thể chứa `t2_high_first` và/hoặc
        `M_first`. Khi cả hai đều vắng mặt -> hành vi GIỐNG HỆT bản v4.1.
        Khi phiên đang ở cửa sổ được chấm đầu tiên (has_scored_window
        đang False):
          - biên trên của Tier-2 là hi = t2_high_first nếu có, ngược lại
            t2_high — áp cho cả đường trực tiếp (s2 >= hi) lẫn biên trên
            của dải streak (t2_low <= s2 < hi);
          - nếu s2 >= hi và có M_first >= 2: lần vượt ngưỡng này chỉ tính
            như một lần streak (streak += 1; BLOCK chỉ khi streak >= M
            theo luật hiện hành) — với M_first >= 2, cửa sổ đầu không
            BLOCK ngay qua đường s2; không có M_first -> BLOCK như hiện
            hành;
          - đường s1 >= th_hi KHÔNG đổi ở mọi cửa sổ.
        Mọi quyết định thật (SAFE/WARN/BLOCK) đều đánh dấu
        has_scored_window = True trước khi trả về."""
        th = self.thresholds[mode]
        th_hi, th_lo = th["th_hi"], th["th_lo"]
        t2_low, t2_high, M = th["t2_low"], th["t2_high"], int(th["M"])
        if sess.terminated:
            return 2  # phiên đã hủy -> không chấm thêm (trả BLOCK)
        # [HC] Trạng thái cửa sổ đầu phải chốt TRƯỚC khi đánh dấu đã chấm.
        is_first_window = not sess.has_scored_window
        if is_first_window and th.get("t2_high_first") is not None:
            hi = float(th["t2_high_first"])
        else:
            hi = t2_high
        m_first = th.get("M_first")
        m_first = int(m_first) if m_first is not None else None
        if m_first is not None and m_first < 2:
            m_first = None  # M_first hợp lệ theo SPEC là >= 2; ngoài -> bỏ qua

        def _decided(level):
            sess.has_scored_window = True
            return level

        a = float(s1)
        if a >= th_hi:
            sess.terminated = True
            return _decided(2)
        if sess.watched or a >= th_lo:
            sess.watched = True
            b = float(s2)
            if b >= hi:
                if is_first_window and m_first is not None:
                    # [HC — ADR-HC-03] Cửa sổ đầu + M_first: vượt ngưỡng
                    # cao chỉ ghi nhận như một lần streak, không BLOCK ngay.
                    sess.streak += 1
                    if sess.streak >= M:
                        sess.terminated = True
                        return _decided(2)
                    return _decided(1)
                sess.terminated = True
                return _decided(2)
            if b >= t2_low:
                sess.streak += 1
                if sess.streak >= M:
                    sess.terminated = True
                    return _decided(2)
                return _decided(1)
            sess.streak = 0
            return _decided(0)
        return _decided(0)

    # -- entry point ----------------------------------------------------------
    def process_event(self, event, mode):
        """Xử lý 1 event -> dict quyết định theo handoff contract S2–S7.

        [v1.2 — Đ7(a) / ADR-YC4-06] Thứ tự cổng S3 trong hàm này là độ lệch
        CÓ CHỦ ĐÍCH so với thứ tự cổng của luật P9 offline (ở luật offline,
        latch `terminated` đứng trước mọi cổng): cổng latch được dời xuống
        dưới cổng `admin_excluded` và cổng tập-chấm `not_in_scoring_set`
        theo SPEC v1.2 §1.3 S3, được ADR-YC4-06 phê chuẩn. Hệ quả có chủ
        đích duy nhất: request NGOÀI tập chấm trên phiên terminated trả
        SKIPPED `not_in_scoring_set` thay vì BLOCK latch; request thuộc
        tập chấm trên phiên terminated vẫn nhận BLOCK latch
        `session_terminated` (bề mặt phát hiện trên tập chấm không đổi).
        Test parity TC-13 khi chạy lại phải ghi nhận độ lệch này như
        waiver có chủ đích, không im lặng.
        """
        t0 = time.perf_counter()
        self.counters["events"] += 1
        flags = []

        # --- validate (S2 đường 2) ---
        if not isinstance(event, dict):
            return self._fail("BAD_EVENT", "event phải là object JSON", t0)
        method = event.get("method")
        endpoint = event.get("endpoint") or event.get("path")
        if not method or not endpoint:
            return self._fail("BAD_EVENT", "thiếu method/endpoint", t0)
        try:
            status = int(event.get("status", 0))
        except (TypeError, ValueError):
            return self._fail("BAD_EVENT", "status sai kiểu", t0)
        try:
            unix = float(event.get("unix", time.time()))
        except (TypeError, ValueError):
            return self._fail("BAD_EVENT", "unix sai kiểu", t0)
        lsid = str(event.get("lsid") or "")
        auth_raw = bool(event.get("auth"))
        uid_raw = event.get("user_id")
        user_id = str(uid_raw) if uid_raw not in (None, "") else None
        # auth_effective mirror converter: auth + status != 401 + user_id
        user_trusted = user_id if (auth_raw and status != 401
                                   and user_id is not None) else None
        claimed = user_id if (user_id is not None and user_trusted is None) else None
        role = event.get("role")
        role = None if role is None else str(role)

        endpoint_n = normalize_endpoint(str(endpoint))
        cls, key = self._classify(str(method), endpoint_n, status, user_trusted)
        ep_id = token_of(key, endpoint_n, self.tokens, self.known_templates)
        if ep_id == UNK_ID:
            self.counters["unk_endpoint"] += 1
        elif ep_id == NOT_FOUND_ID:
            self.counters["not_found_endpoint"] += 1

        rec = {"unix": unix, "method": str(method).strip().upper(),
               "endpoint": endpoint_n, "status": status,
               "ip": str(event.get("ip") or ""),
               "ua": str(event.get("ua") or ""), "key": key, "ep_id": ep_id}
        if event.get("status") is None:
            flags.append("st_defaulted")

        # --- định tuyến theo lớp ---
        if cls == "auth_maintenance":
            return {"scored": False, "reason": "auth_maintenance",
                    "latency_ms": self._ms(t0)}
        if cls == "external_agent":
            return {"scored": False, "reason": "external_agent",
                    "latency_ms": self._ms(t0)}
        if cls == "auth_lifecycle":
            sess = self._handle_login(unix, user_trusted, lsid)
            return {"scored": False, "reason": "login",
                    "session_id": sess.session_id, "latency_ms": self._ms(t0)}
        if cls == "logout":
            sess = self._handle_logout(unix, user_trusted, lsid)
            if sess is not None:
                return {"scored": False, "reason": "logout",
                        "session_id": sess.session_id,
                        "latency_ms": self._ms(t0)}
            # logout trôi -> như behavioral
            cls = "behavioral"

        if cls == "behavioral":
            if user_trusted is not None:
                sess = self._handle_auth_behavioral(rec, unix, user_trusted, lsid)
            else:
                self._handle_anon_behavioral(rec, unix, lsid, claimed)
                return {"scored": False, "reason": "anonymous",
                        "latency_ms": self._ms(t0)}
        else:  # pragma: no cover - phòng thủ
            return self._fail("BAD_EVENT", "lớp event không xử lý được", t0)

        # --- trigger S3 ---
        # Thứ tự cổng [v1.2 — Đ7(a), ADR-YC4-06]: admin_excluded ->
        # not_in_scoring_set -> latch terminated -> insufficient_data ->
        # chấm (S4–S7). Độ lệch có chủ đích so với luật P9 offline (latch
        # đứng trước mọi cổng) — xem docstring của process_event; parity
        # TC-13 phải ghi waiver này khi chạy lại, không im lặng.
        if role == "admin" or key in self.admin_pairs:
            return {"scored": False, "reason": "admin_excluded",
                    "session_id": sess.session_id, "latency_ms": self._ms(t0)}
        if role is None and user_trusted is not None:
            flags.append("role_unknown")  # S3(2): coi như customer, vẫn chấm
        if ep_id not in self.scoring_ids:
            return {"scored": False, "reason": "not_in_scoring_set",
                    "session_id": sess.session_id, "latency_ms": self._ms(t0)}
        if sess.terminated:
            return {"scored": True, "reason": "session_terminated",
                    "session_id": sess.session_id, "s1": None, "s2": None,
                    "level": 2, "decision": "BLOCK", "mode": mode,
                    "model_version": MODEL_VERSION, "latency_ms": self._ms(t0)}
        # [HC — ADR-HC-01] Cổng MIN_REQ đếm CHỈ đoạn authenticated
        # (n_auth_behavioral), khớp định nghĩa auth_prefix của converter —
        # KHÔNG đếm len(sess.behavioral) như trước (vốn gồm cả đoạn tiền-
        # đăng-nhập đã stitch + record login lọt chuỗi). Lát cắt cửa sổ
        # behavioral[-20:] giữ nguyên, vẫn gồm ngữ cảnh tiền-đăng-nhập.
        n_auth = sess.n_auth_behavioral
        if n_auth < MIN_REQ:
            return {"scored": False, "reason": "insufficient_data",
                    "session_id": sess.session_id,
                    "n_behavioral": len(sess.behavioral),
                    "n_auth_behavioral": n_auth,
                    "latency_ms": self._ms(t0)}

        # --- S4–S7: chấm ---
        s1, s2, _called, feats = self._score_window(sess, mode, flags)
        if s1 is None:
            self.counters["decisions_error"] += 1
            return {"scored": True, "reason": "feature_error",
                    "session_id": sess.session_id, "s1": None, "s2": None,
                    "level": None, "decision": "ERROR", "mode": mode,
                    "model_version": MODEL_VERSION, "flags": flags,
                    "latency_ms": self._ms(t0)}
        level = self._combine(sess, s1, s2, mode)
        decision = LEVEL_NAME[level]
        self.counters["scored"] += 1
        self.counters["decisions_" + decision.lower()] += 1
        return {"scored": True, "session_id": sess.session_id,
                "s1": s1, "s2": s2, "level": level, "decision": decision,
                "features": dict(zip(FEATURE_NAMES, feats)),
                "mode": mode, "model_version": MODEL_VERSION,
                "endpoint": key, "flags": flags,
                "latency_ms": self._ms(t0)}

    # -- snapshot -------------------------------------------------------------
    def snapshot(self):
        data = {"version": 1, "sessions": [], "anon_blocks": []}
        for sess in self.open_auth.values():
            data["sessions"].append({
                "session_id": sess.session_id, "principal": sess.principal,
                "behavioral": sess.behavioral,
                "last_behavioral_unix": sess.last_behavioral_unix,
                "owned_lsids": sorted(sess.owned_lsids),
                "watched": sess.watched, "streak": sess.streak,
                "terminated": sess.terminated,
                "created_unix": sess.created_unix,
                # [HC] Hai trường mới — bắt buộc persist, nếu không căn
                # chỉnh mất hiệu lực sau mỗi vòng snapshot (app.py 60s).
                "n_auth_behavioral": sess.n_auth_behavioral,
                "has_scored_window": sess.has_scored_window,
            })
        for b in self.anon_blocks.values():
            data["anon_blocks"].append({
                "lsid": b.lsid, "behavioral": b.behavioral,
                "last_behavioral_unix": b.last_behavioral_unix,
                "last_any_unix": b.last_any_unix,
                "claimed_set": sorted(b.claimed_set), "hard_cut": b.hard_cut,
            })
        return data

    def restore(self, data):
        if not isinstance(data, dict) or data.get("version") != 1:
            raise ValueError("snapshot version không hỗ trợ")
        for s in data.get("sessions", []):
            sess = _Session(s["principal"], s.get("created_unix", time.time()))
            sess.session_id = s["session_id"]
            sess.behavioral = s.get("behavioral", [])
            sess.last_behavioral_unix = s.get("last_behavioral_unix")
            sess.owned_lsids = set(s.get("owned_lsids", []))
            sess.watched = bool(s.get("watched"))
            sess.streak = int(s.get("streak", 0))
            sess.terminated = bool(s.get("terminated"))
            # [HC] Khôi phục hai trường mới. Snapshot định dạng CŨ (v4.1)
            # không có hai trường này -> suy giá trị mặc định AN TOÀN:
            #  - n_auth_behavioral: behavioral của snapshot cũ không mang
            #    segment nên KHÔNG khôi phục được số record authenticated
            #    thật. Gán 0 (không suy đoán bằng len(behavioral) — làm vậy
            #    sẽ tái lập đúng lệch đếm gây F-W4-2: đếm cả tiền-đăng-
            #    nhập/login lọt chuỗi là authenticated). Hệ quả duy nhất:
            #    phiên khôi phục cần tích lũy lại đủ MIN_REQ record
            #    authenticated mới trước lần chấm tiếp theo; lát cắt cửa
            #    sổ (ngữ cảnh) không đổi.
            #  - has_scored_window: suy từ trạng thái luật đã persist —
            #    phiên đã watched / đang streak / đã terminated thì chắc
            #    chắn đã có cửa sổ được chấm; ngoài ra False. (Giới hạn đã
            #    biết: cửa sổ SAFE không-watched ở mode saving không để
            #    lại dấu vết nào trong snapshot cũ nên không suy ra được.)
            _na = s.get("n_auth_behavioral")
            sess.n_auth_behavioral = int(_na) if _na is not None else 0
            _hsw = s.get("has_scored_window")
            if _hsw is not None:
                sess.has_scored_window = bool(_hsw)
            else:
                sess.has_scored_window = bool(
                    sess.watched or sess.terminated or sess.streak > 0)
            self.open_auth[sess.principal] = sess
            for l in sess.owned_lsids:
                self.lsid_owner[l] = sess
        for b in data.get("anon_blocks", []):
            blk = _AnonBlock(b["lsid"])
            blk.behavioral = b.get("behavioral", [])
            blk.last_behavioral_unix = b.get("last_behavioral_unix")
            blk.last_any_unix = b.get("last_any_unix")
            blk.claimed_set = set(b.get("claimed_set", []))
            blk.hard_cut = bool(b.get("hard_cut"))
            self.anon_blocks[blk.lsid] = blk

    # -- helpers ---------------------------------------------------------------
    @staticmethod
    def _ms(t0):
        return round((time.perf_counter() - t0) * 1000.0, 3)

    def _fail(self, code, error, t0):
        return {"error": error, "code": code, "retryable": False,
                "latency_ms": self._ms(t0)}
