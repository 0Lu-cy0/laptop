#!/usr/bin/env bash
# cascade_up.sh — khởi động sidecar cascade-service (YC4).
#
# Quy ước đã chốt (SPEC_Tich_hop_v4.md + quyết định port):
#   middleware BE mặc định NCKH_SIDECAR_URL=http://127.0.0.1:8123
#   -> sidecar PHẢI chạy ở cổng 8123. Script này set CASCADE_PORT=8123
#   (app.py mặc định 3053 — KHÔNG dùng mặc định đó).
#
# Việc làm, theo thứ tự:
#   1. Kiểm tra hash 4 artifact với freeze_manifest_v4.json (FV-1).
#      Lệch -> DỪNG, không khởi động.
#   2. Nếu cổng $CASCADE_PORT đã có tiến trình lắng nghe -> từ chối chạy trùng.
#   3. Chạy nền: nohup "$VENV/bin/python app.py" >> "$LOG" 2>&1, lưu PID.
#
# Biến môi trường (đều có mặc định):
#   CASCADE_PORT (8123) | CASCADE_MODE (full) | CASCADE_HOST (127.0.0.1)
#   CASCADE_LOG (/tmp/sidecar_yc4.log) | NCKH_VENV (~/workspace/nckh/venv)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE="$(cd "$HERE/.." && pwd)"
VENV="${NCKH_VENV:-$HOME/workspace/nckh/venv}"
PY="$VENV/bin/python"

export CASCADE_PORT="${CASCADE_PORT:-8123}"
export CASCADE_MODE="${CASCADE_MODE:-full}"
export CASCADE_HOST="${CASCADE_HOST:-127.0.0.1}"
LOG="${CASCADE_LOG:-/tmp/sidecar_yc4.log}"
PIDFILE="$SERVICE/.cascade.pid"

echo "[cascade_up] service dir: $SERVICE"
echo "[cascade_up] port=$CASCADE_PORT mode=$CASCADE_MODE host=$CASCADE_HOST"

# --- 1. kiểm hash trước khi chạy (FV-1) ---
if [ ! -x "$PY" ]; then
  echo "[cascade_up] LỖI: không thấy python venv tại $PY" >&2
  exit 1
fi
"$PY" - "$SERVICE" <<'EOF'
import hashlib, json, sys
from pathlib import Path
svc = Path(sys.argv[1])
models = svc / "models"
man = json.loads((models / "freeze_manifest_v4.json").read_text())
bad = []
for name, want in man["files"].items():
    p = models / name
    h = hashlib.sha256(p.read_bytes()).hexdigest()
    if h != want:
        bad.append(f"{name}: ky vong {want[:16]}..., thuc te {h[:16]}...")
if bad:
    print("[cascade_up] HASH MISMATCH:\n  " + "\n  ".join(bad))
    sys.exit(1)
print(f"[cascade_up] hash OK: {len(man['files'])} file khop manifest "
      f"(artifact_version={man.get('artifact_version')})")
EOF

# --- 2. chống chạy trùng: cổng đã lắng nghe -> từ chối ---
if "$PY" - "$CASCADE_PORT" <<'EOF' 2>/dev/null
import socket, sys
port = int(sys.argv[1])
s = socket.socket()
s.settimeout(2)
sys.exit(0 if s.connect_ex(("127.0.0.1", port)) == 0 else 1)
EOF
then
  echo "[cascade_up] TỪ CHỐI: cổng $CASCADE_PORT đã có tiến trình lắng nghe" \
       "(sidecar đang chạy?) — không chạy trùng." >&2
  exit 2
fi
if [ -f "$PIDFILE" ]; then
  oldpid="$(cat "$PIDFILE" 2>/dev/null || true)"
  if [ -n "$oldpid" ] && kill -0 "$oldpid" 2>/dev/null; then
    echo "[cascade_up] TỪ CHỐI: PID $oldpid trong $PIDFILE còn sống." >&2
    exit 2
  fi
fi

# --- 3. chạy nền ---
cd "$SERVICE"
# shellcheck disable=SC2086
nohup "$PY" app.py >> "$LOG" 2>&1 &
NEWPID=$!
echo "$NEWPID" > "$PIDFILE"
echo "[cascade_up] đã khởi động PID $NEWPID, log: $LOG"
sleep 8
if ! kill -0 "$NEWPID" 2>/dev/null; then
  echo "[cascade_up] LỖI: tiến trình chết ngay sau khởi động — xem $LOG" >&2
  rm -f "$PIDFILE"
  exit 1
fi
if curl -sf -m 5 "http://127.0.0.1:${CASCADE_PORT}/v1/health" >/dev/null 2>&1; then
  echo "[cascade_up] /v1/health OK trên cổng $CASCADE_PORT"
else
  echo "[cascade_up] CẢNH BÁO: /v1/health chưa trả lời — xem $LOG" >&2
fi
