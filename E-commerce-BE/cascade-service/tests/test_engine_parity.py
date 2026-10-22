#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_engine_parity.py — TC-13 / A8: đối chứng điểm sidecar với tham chiếu P9.

Nạp 200 cửa sổ val (mẫu dàn đều, deterministic) từ
work/yc3/results/p9_val_scores.npz (file điểm tham chiếu P9), dựng lại đặc trưng
(X float32 từ dataio.load_windows — đúng đầu vào rescore §1.6.5) và chuỗi
(seq ep/st/dt/cx từ dataio.load_seq), rồi chấm bằng code sidecar:
  - s1 = loaders.tier1_score  so với s1 P9, dung sai A-T1 < 1e-6
  - s2 = loaders.tier2_score  so với s2 P9, dung sai A-T2 < 1e-3

Kiểm tra phụ (port đặc trưng): engine_v4.compute_features vs
converter_v4.compute_features trên 5 bộ bản ghi tổng hợp — phải khớp tuyệt đối.

Khung: Model QA Specialist (bản IF + LSTM-AE): finding bắt buộc có evidence;
không audit "model mình xây" — test này chấm code sidecar (YC4) với điểm
tham chiếu độc lập từ YC3 (P9).

Chạy: ~/workspace/nckh/venv/bin/python tests/test_engine_parity.py
Thoát 0 = PASS cả hai, 1 = FAIL.
"""
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent          # cascade-service/tests
SERVICE = HERE.parent                            # cascade-service
LAPTOP_REVIEW = SERVICE.parent.parent.parent    # laptop_review
YC3_CODE = LAPTOP_REVIEW / "work" / "yc3" / "code"
YC3_RESULTS = LAPTOP_REVIEW / "work" / "yc3" / "results"
YC2_CONV = LAPTOP_REVIEW / "work" / "yc2" / "conv"

sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(YC3_CODE))
sys.path.insert(0, str(YC2_CONV))

import dataio  # noqa: E402
import loaders  # noqa: E402
from engine_v4 import compute_features as eng_compute_features  # noqa: E402
from converter_v4 import compute_features as conv_compute_features  # noqa: E402

TOL_T1 = 1e-6   # §1.6.5 A-T1
TOL_T2 = 1e-3   # §1.6.5 A-T2
N_SAMPLE = 200


def main():
    models_dir = SERVICE / "models"
    tier1_pkg = loaders.load_tier1(models_dir)
    tier2 = loaders.load_tier2(models_dir)
    print(f"[parity] nạp artifact OK (models: {models_dir})")

    # --- tham chiếu P9 + đầu vào rescore §1.6.5 ---
    z9 = np.load(YC3_RESULTS / "p9_val_scores.npz", allow_pickle=True)
    s1_ref = np.asarray(z9["s1"], dtype=np.float64)
    s2_ref = np.asarray(z9["s2"], dtype=np.float64)
    n = len(s1_ref)
    assert len(s2_ref) == n, (len(s1_ref), len(s2_ref))
    Xv, meta = dataio.load_windows("val")
    seq = dataio.load_seq("val")
    assert Xv.shape == (n, 8) and seq["ep"].shape == (n, 20)
    print(f"[parity] val windows: n={n} (X {Xv.shape}, seq ep {seq['ep'].shape})")

    # 200 cửa sổ mẫu dàn đều — deterministic, phủ cả normal lẫn attack
    idx = np.linspace(0, n - 1, N_SAMPLE).astype(np.int64)
    is_atk = np.asarray(z9["window_label"])[idx]
    print(f"[parity] mẫu {N_SAMPLE} cửa sổ: {int(is_atk.sum())} attack, "
          f"{N_SAMPLE - int(is_atk.sum())} normal")

    # --- A-T1: s1 ---
    s1 = np.asarray(loaders.tier1_score(tier1_pkg, Xv[idx]), dtype=np.float64)
    d1 = float(np.max(np.abs(s1 - s1_ref[idx])))
    pass_t1 = d1 < TOL_T1
    print(f"[parity] A-T1: max|s1_sidecar - s1_P9| = {d1:.3e} "
          f"(dung sai < {TOL_T1:.0e}) -> {'PASS' if pass_t1 else 'FAIL'}")

    # --- A-T2: s2 (chấm batch 200 cửa sổ qua loaders.tier2_score) ---
    ep, st = seq["ep"][idx], seq["st"][idx]
    dt, cx = seq["dt"][idx].astype(np.float32), seq["cx"][idx].astype(np.float32)
    s2 = np.asarray(loaders.tier2_score(tier2, ep, st, dt, cx),
                    dtype=np.float64)
    d2 = float(np.max(np.abs(s2 - s2_ref[idx])))
    pass_t2 = d2 < TOL_T2
    print(f"[parity] A-T2: max|s2_sidecar - s2_P9| = {d2:.3e} "
          f"(dung sai < {TOL_T2:.0e}) -> {'PASS' if pass_t2 else 'FAIL'}")

    # --- kiểm tra phụ: port compute_features (sidecar vs converter) ---
    rng = np.random.default_rng(20261021)
    sens = {f"PUT /api/users/change-password", "POST /api/cart/items"}
    max_fd = 0.0
    cases = 0
    for trial in range(5):
        m = int(rng.integers(3, 25))
        t0 = 1700000000.0 + trial * 100000
        gaps = rng.uniform(0.05, 300.0, size=m - 1)
        ts = [t0] + [t0 + float(gaps[:i + 1].sum()) for i in range(m - 1)]
        endpoints = [f"/api/products/{int(rng.integers(1, 50))}"
                     for _ in range(m)]
        statuses = [int(rng.choice([200, 200, 200, 201, 400, 404, 500]))
                    for _ in range(m)]
        ips = [f"10.0.{int(rng.integers(0, 3))}.{int(rng.integers(1, 250))}"
               for _ in range(m)]
        uas = [f"UA-{int(rng.integers(0, 3))}" for _ in range(m)]
        pairs = ["GET /api/products/:id"] * (m - 1) + \
                ["PUT /api/users/change-password"]
        a = eng_compute_features(ts, endpoints, statuses, ips, uas, pairs,
                                 sens)
        b = conv_compute_features(ts, endpoints, statuses, ips, uas, pairs,
                                  sens, frozenset())
        assert len(a) == len(b) == 8
        fd = max(abs(x - y) for x, y in zip(a, b))
        max_fd = max(max_fd, fd)
        cases += 1
    pass_feat = max_fd == 0.0
    print(f"[parity] port compute_features: {cases} case, "
          f"max|diff| = {max_fd:.3e} -> {'PASS (byte-identical)' if pass_feat else 'FAIL'}")

    ok = pass_t1 and pass_t2 and pass_feat
    print(f"[parity] KẾT LUẬN: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
