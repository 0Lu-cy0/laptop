#!/usr/bin/env bash
# scripts/cascade_up.sh — Khoi dong sidecar cham diem cascade (YC4).
# 1) Xac thuc sha256 4 file artifact trong cascade-service/models/ voi
#    freeze_manifest_v4.json (FV-1: hash lech -> TU CHOI khoi dong, exit 1).
# 2) Khoi dong app.py bang venv YC3, ghi pidfile + log.
set -euo pipefail

BE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SIDECAR_DIR="$BE_DIR/cascade-service"
MODELS_DIR="$SIDECAR_DIR/models"
MANIFEST="$MODELS_DIR/freeze_manifest_v4.json"
VENV="${NCKH_VENV:-$HOME/workspace/nckh/venv}"
PORT="${NCKH_SIDECAR_PORT:-8123}"
PIDFILE="$BE_DIR/logs/cascade-service.pid"
LOGFILE="$BE_DIR/logs/cascade-service.log"

mkdir -p "$BE_DIR/logs"

echo "[cascade_up] 1/3 Kiem tra hash artifact (FV-1)..."
if [ ! -f "$MANIFEST" ]; then
  echo "[cascade_up] LOI: khong tim thay manifest: $MANIFEST" >&2
  exit 1
fi
if [ ! -x "$VENV/bin/python" ]; then
  echo "[cascade_up] LOI: khong tim thay venv python: $VENV/bin/python" >&2
  exit 1
fi
"$VENV/bin/python" - "$MANIFEST" "$MODELS_DIR" <<'EOF'
import hashlib, json, sys, os
manifest, models_dir = sys.argv[1], sys.argv[2]
d = json.load(open(manifest))
files = d.get("files", {})
if not files:
    print("manifest khong co muc 'files' -> tu choi khoi dong", file=sys.stderr)
    sys.exit(1)
ok = True
for name, expect in files.items():
    p = os.path.join(models_dir, name)
    if not os.path.isfile(p):
        print(f"cascade_hash_mismatch: thieu file {name}", file=sys.stderr); ok = False; continue
    h = hashlib.sha256(open(p, "rb").read()).hexdigest()
    if h != expect:
        print(f"cascade_hash_mismatch: {name} ky vong {expect} thuc te {h}", file=sys.stderr); ok = False
    else:
        print(f"  OK {name}")
if not ok:
    sys.exit(1)
print("hash artifact khop freeze manifest — duoc phep khoi dong")
EOF

echo "[cascade_up] 2/3 Khoi dong sidecar (port $PORT)..."
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "[cascade_up] sidecar da chay (pid $(cat "$PIDFILE")) — khong khoi dong them"
  exit 0
fi
# [YC4 attempt 2 — Đ7] Nap CASCADE_INTERNAL_SECRET cho sidecar tu
# E-commerce-BE/.env CHI KHI bien chua set trong moi truong. Gia tri chi duoc
# export cho tien trinh con — TUYET DOI khong echo/in gia tri ra stdout/log.
if [ -z "${CASCADE_INTERNAL_SECRET:-}" ] && [ -f "$BE_DIR/.env" ]; then
  _nckh_secret="$(grep -E '^CASCADE_INTERNAL_SECRET=' "$BE_DIR/.env" | tail -n 1 | sed -E 's/^CASCADE_INTERNAL_SECRET=//; s/\r$//' || true)"
  if [ -n "$_nckh_secret" ]; then
    CASCADE_INTERNAL_SECRET="$_nckh_secret"
    export CASCADE_INTERNAL_SECRET
    echo "[cascade_up] da nap CASCADE_INTERNAL_SECRET tu .env (gia tri khong duoc in)"
  fi
  unset _nckh_secret
fi
cd "$SIDECAR_DIR"
CASCADE_PORT="$PORT" nohup "$VENV/bin/python" app.py >> "$LOGFILE" 2>&1 &
echo $! > "$PIDFILE"
echo "[cascade_up] pid $(cat "$PIDFILE"), log: $LOGFILE"

echo "[cascade_up] 3/3 Cho health check..."
for i in $(seq 1 30); do
  if curl -sf "http://127.0.0.1:$PORT/v1/health" >/dev/null 2>&1; then
    echo "[cascade_up] sidecar HEALTHY tren port $PORT"
    exit 0
  fi
  sleep 1
done
echo "[cascade_up] LOI: sidecar khong healthy sau 30s — xem $LOGFILE" >&2
exit 1
