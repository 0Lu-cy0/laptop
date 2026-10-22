# -*- coding: utf-8 -*-
"""
loaders.py — nạp artifact đóng băng cascade v4.1 cho sidecar YC4.

Thực thi đúng 4 điểm L1–L4 trong work/yc3/logs/loader_notes_yc4.md:
  L1: load_tier2 đọc config["n_ep"] và SO SÁNH với số hàng embedding thực tế.
  L2/L3: encode_window sinh thêm kênh cx (không trông chờ đầu vào có sẵn).
  L4: tier2_score BỎ assert use_ctx, tôn trọng s2_agg trong config ("mean").

Không train lại, không đổi ngưỡng, không hiệu chuẩn lại — chỉ nạp.
"""
import math
import pickle
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

PAD_ID = 0
UNK_ID = 124
NOT_FOUND_ID = 125
WINDOW = 20

_TIER1_REQUIRED_KEYS = (
    "model_A", "model_B", "scaler", "ref_A", "ref_B", "thresholds", "features",
)

_FEATURE_ORDER = [
    "request_count",
    "session_duration",
    "requests_per_second",
    "error_4xx_ratio",
    "context_drift_score",
    "sensitive_endpoint_ratio",
    "endpoint_diversity",
    "interval_cv",
]


# ---------------------------------------------------------------------------
# LSTMAE — port NGUYÊN VĂN kiến trúc từ work/yc3/code/tier2.py (lớp LSTMAE),
# giữ đúng chữ ký v4 + bí danh L1 (n_ep / emb_ep_dim / emb_st_dim / layers).
# ---------------------------------------------------------------------------
class LSTMAE(nn.Module):
    """LSTM autoencoder: encoder LSTM -> Linear+tanh -> latent z
    -> Linear+ReLU -> decoder LSTM (đầu vào là cùng một vector suy từ z,
    lặp lại ở mọi bước — không teacher forcing) -> các đầu ra ep/st/dt(/cx).

    Đầu vào mỗi bước: emb_ep(ep) + emb_st(st) + dt (1) + cx (1 nếu use_ctx).
    dt được dùng NGUYÊN TRẠNG (đã log1p trong dataset — G0-DT).
    """

    def __init__(self, vocab=126, n_st=4, emb_ep=8, emb_st=4, hidden=64,
                 latent=32, num_layers=1, use_ctx=True,
                 w_st=0.5, w_dt=0.5, w_cx=0.5, **kwargs):
        super().__init__()
        # Bí danh L1: n_ep / emb_ep_dim / emb_st_dim / layers.
        if kwargs.get("n_ep") is not None:
            vocab = kwargs.pop("n_ep")
        if kwargs.get("emb_ep_dim") is not None:
            emb_ep = kwargs.pop("emb_ep_dim")
        if kwargs.get("emb_st_dim") is not None:
            emb_st = kwargs.pop("emb_st_dim")
        if kwargs.get("layers") is not None:
            num_layers = kwargs.pop("layers")
        if kwargs:
            raise TypeError(f"LSTMAE: tham số lạ {sorted(kwargs)}")
        self.vocab = self.n_ep = int(vocab)
        self.n_st = int(n_st)
        self.emb_ep_dim = int(emb_ep)
        self.emb_st_dim = int(emb_st)
        self.hidden = int(hidden)
        self.latent = int(latent)
        self.num_layers = int(num_layers)
        self.use_ctx = bool(use_ctx)
        self.w_st, self.w_dt, self.w_cx = float(w_st), float(w_dt), float(w_cx)

        d_in = self.emb_ep_dim + self.emb_st_dim + 1 + (1 if self.use_ctx else 0)
        self.d_in = d_in
        self.emb_ep = nn.Embedding(self.vocab, self.emb_ep_dim, padding_idx=PAD_ID)
        self.emb_st = nn.Embedding(self.n_st, self.emb_st_dim, padding_idx=PAD_ID)
        self.enc = nn.LSTM(d_in, self.hidden, num_layers=self.num_layers,
                           batch_first=True)
        self.to_z = nn.Linear(self.hidden, self.latent)
        self.from_z = nn.Linear(self.latent, self.hidden)
        self.dec = nn.LSTM(self.hidden, self.hidden, num_layers=self.num_layers,
                           batch_first=True)
        self.out_ep = nn.Linear(self.hidden, self.vocab)
        self.out_st = nn.Linear(self.hidden, self.n_st)
        self.out_dt = nn.Linear(self.hidden, 1)
        self.out_cx = nn.Linear(self.hidden, 1) if self.use_ctx else None

    def forward(self, ep, st, dt, cx=None):
        """ep/st: LongTensor (B, T); dt/cx: FloatTensor (B, T).
        Trả (logits_ep (B,T,vocab), logits_st (B,T,n_st), pred_dt (B,T),
        pred_cx (B,T) hoặc None nếu use_ctx=False)."""
        feats = [self.emb_ep(ep), self.emb_st(st), dt.unsqueeze(-1)]
        if self.use_ctx:
            if cx is None:
                raise ValueError("use_ctx=True nhưng forward không nhận kênh cx")
            feats.append(cx.unsqueeze(-1))
        x = torch.cat(feats, dim=-1)
        _, (h, _) = self.enc(x)
        z = torch.tanh(self.to_z(h[-1]))
        dec_in = torch.relu(self.from_z(z)).unsqueeze(1).expand(
            -1, ep.shape[1], -1).contiguous()
        d, _ = self.dec(dec_in)
        pred_cx = self.out_cx(d).squeeze(-1) if self.use_ctx else None
        return (self.out_ep(d), self.out_st(d),
                self.out_dt(d).squeeze(-1), pred_cx)


# ---------------------------------------------------------------------------
# Tier-1
# ---------------------------------------------------------------------------
def load_tier1(models_dir):
    """Nạp Tier1_IForest.pkl; kiểm tra đủ khoá + thứ tự 8 đặc trưng."""
    path = Path(models_dir) / "Tier1_IForest.pkl"
    with open(path, "rb") as f:
        pkg = pickle.load(f)
    missing = [k for k in _TIER1_REQUIRED_KEYS if k not in pkg]
    if missing:
        raise ValueError(f"Tier1_IForest.pkl thiếu khoá: {missing}")
    if list(pkg["features"]) != _FEATURE_ORDER:
        raise ValueError(f"thứ tự đặc trưng Tier-1 lệch: {list(pkg['features'])}")
    for rk in ("ref_A", "ref_B"):
        ref = np.asarray(pkg[rk])
        if ref.ndim != 1 or ref.shape[0] == 0:
            raise ValueError(f"{rk} không phải mảng 1 chiều đã sắp xếp")
        if not bool((np.diff(ref) >= 0).all()):
            raise ValueError(f"{rk} chưa sắp xếp tăng dần")
    th = pkg["thresholds"]
    if not isinstance(th, dict) or "full" not in th or "saving" not in th:
        raise ValueError("thresholds Tier-1 thiếu mode full/saving")
    return pkg


def tier1_score(pkg, X):
    """s1 = max(rank_A, rank_B); rank = ECDF phía phải của -score_samples
    trên 85.520 ref đã đóng băng (§1.3.4 loader notes). X: (N,8) float32,
    đúng thứ tự _FEATURE_ORDER."""
    X = np.asarray(X, dtype=np.float64)
    raw_A = -pkg["model_A"].score_samples(X)
    rank_A = np.searchsorted(pkg["ref_A"], raw_A, side="right") / len(pkg["ref_A"])
    raw_B = -pkg["model_B"].score_samples(pkg["scaler"].transform(X))
    rank_B = np.searchsorted(pkg["ref_B"], raw_B, side="right") / len(pkg["ref_B"])
    return np.maximum(rank_A, rank_B)


# ---------------------------------------------------------------------------
# Tier-2
# ---------------------------------------------------------------------------
def load_tier2(models_dir):
    """Nạp Tier2_LSTM.pt (weights_only=True).

    L1: đọc config["n_ep"], so với số hàng embedding thực tế của state_dict;
    lệch -> ValueError (từ chối, không suy diễn bừa).
    """
    path = Path(models_dir) / "Tier2_LSTM.pt"
    pkg = torch.load(str(path), map_location="cpu", weights_only=True)
    cfg = pkg.get("config") or {}
    n_ep_cfg = int(cfg.get("n_ep", 0))
    state = pkg.get("state_dict") or {}
    emb_w = state.get("emb_ep.weight")
    if emb_w is None:
        raise ValueError("Tier2_LSTM.pt: state_dict thiếu emb_ep.weight")
    n_ep_state = int(emb_w.shape[0])
    if n_ep_cfg and n_ep_cfg != n_ep_state:
        raise ValueError(
            f"L1 vocab mismatch: config n_ep={n_ep_cfg} != "
            f"số hàng embedding={n_ep_state}")
    model = LSTMAE(
        hidden=cfg.get("hidden", 64), latent=cfg.get("latent", 32),
        use_ctx=cfg.get("use_ctx", True),
        w_st=cfg.get("w_st", 0.5), w_dt=cfg.get("w_dt", 0.5),
        w_cx=cfg.get("w_cx", 0.5),
        n_ep=n_ep_state, n_st=cfg.get("n_st", 4),
        emb_ep_dim=cfg.get("emb_ep_dim", 8),
        emb_st_dim=cfg.get("emb_st_dim", 4),
        layers=cfg.get("num_layers", 1),
    )
    model.load_state_dict(state)
    model.eval()
    return {"model": model, "config": cfg, "endpoint_map": pkg.get("endpoint_map", {}),
            "pad_id": int(pkg.get("pad_id", 0)), "thresholds": pkg.get("thresholds", {})}


def _token_loss_per_step(model, ep, st, dt, cx):
    """Mất mát tái tạo từng bước (B, T):
    l_t = CE(ep) + w_st*CE(st) + w_dt*(pred_dt-dt)^2 [+ w_cx*(pred_cx-cx)^2],
    bằng 0 tại bước PAD (ep == 0). Port từ tier2.py::token_loss."""
    ep_t = torch.as_tensor(np.ascontiguousarray(ep), dtype=torch.long)
    st_t = torch.as_tensor(np.ascontiguousarray(st), dtype=torch.long)
    dt_t = torch.as_tensor(np.ascontiguousarray(dt), dtype=torch.float32)
    cx_t = (None if cx is None
            else torch.as_tensor(np.ascontiguousarray(cx), dtype=torch.float32))
    with torch.no_grad():
        le, ls, ld, lc = model(ep_t, st_t, dt_t, cx_t)
        loss = (F.cross_entropy(le.transpose(1, 2), ep_t, reduction="none")
                + float(model.w_st) * F.cross_entropy(ls.transpose(1, 2), st_t,
                                                      reduction="none")
                + float(model.w_dt) * (ld - dt_t) ** 2)
        # L4: không assert use_ctx — xử lý cả hai nhánh, lấy trọng số từ model.
        if lc is not None:
            if cx_t is None:
                raise ValueError("model.use_ctx=True nhưng thiếu kênh cx")
            loss = loss + float(model.w_cx) * (lc - cx_t) ** 2
        mask = (ep_t > 0).float()
        return (loss * mask).detach().cpu().numpy()


def tier2_score(tier2, ep, st, dt, cx):
    """s2: gộp mất mát từng bước trên BƯỚC THẬT (ep > 0), tôn trọng s2_agg
    trong config (L4). Artifact v4.1: s2_agg="mean"."""
    agg = str((tier2["config"] or {}).get("s2_agg", "mean")).lower()
    tok = _token_loss_per_step(tier2["model"], ep, st, dt, cx)  # (B, T)
    ep_a = np.asarray(ep)
    out = np.zeros(tok.shape[0], dtype=np.float64)
    for i in range(tok.shape[0]):
        real = ep_a[i] > 0
        vals = tok[i][real].astype(np.float64)
        if vals.size == 0:
            out[i] = 0.0
        elif agg == "mean":
            out[i] = float(vals.mean())
        elif agg == "max":
            out[i] = float(vals.max())
        elif agg in ("top3_mean", "topk_mean", "topk"):
            k = min(3, vals.size)
            out[i] = float(np.sort(vals)[-k:].mean())
        elif agg == "sum":
            out[i] = float(vals.sum())
        else:
            raise ValueError(f"s2_agg không hỗ trợ: {agg!r}")
    return out


# ---------------------------------------------------------------------------
# Mã hoá cửa sổ Tier-2 — L2/L3: encode_window SINH thêm kênh cx.
# Port từ converter_v4.py §7.3.5 (đệm trái 20):
#   ep theo endpoint_map (lạ -> 124/125 do tầng ánh xạ quyết định),
#   st ∈ {0..3}, dt bước thật đầu = 0 / sau = log1p(Δt giây),
#   cx = ((ip != ip0) + (ua != ua0)) / 2 so với request ĐẦU CỬA SỔ.
# ---------------------------------------------------------------------------
def encode_window(records, token_of, window=WINDOW):
    """records: list dict {ep_id, status, unix, ip, ua} (đã lọc, theo thứ tự).
    token_of(ep_id) — ở đây ep_id đã được ánh xạ trước; hàm giữ tham số để
    rõ hợp đồng. Trả (ep, st, dt, cx) mỗi mảng shape (window,), và cờ
    dt_clamped (True nếu gặp Δt âm và đã clamp về 0)."""
    m = len(records)
    ep = np.zeros(window, dtype=np.int64)
    st = np.zeros(window, dtype=np.int64)
    dt = np.zeros(window, dtype=np.float32)
    cx = np.zeros(window, dtype=np.float32)
    dt_clamped = False
    if m == 0:
        return ep, st, dt, cx, dt_clamped
    off = window - m
    ip0 = records[0].get("ip") or ""
    ua0 = records[0].get("ua") or ""
    prev_unix = None
    for j, r in enumerate(records):
        col = off + j
        ep[col] = int(r["ep_id"])
        s = r.get("status")
        if s is None:
            st[col] = 1
        elif s >= 500:
            st[col] = 3
        elif 400 <= s <= 499:
            st[col] = 2
        else:
            st[col] = 1
        if j == 0:
            dt[col] = 0.0
        else:
            gap = float(r["unix"]) - float(prev_unix)
            if gap < 0:
                gap = 0.0
                dt_clamped = True
            dt[col] = math.log1p(gap)
        cx[col] = (((r.get("ip") or "") != ip0) + ((r.get("ua") or "") != ua0)) / 2.0
        prev_unix = r["unix"]
    return ep, st, dt, cx, dt_clamped
