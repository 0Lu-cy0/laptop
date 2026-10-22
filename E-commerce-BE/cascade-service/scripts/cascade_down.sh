#!/usr/bin/env bash
# cascade_down.sh — dừng đúng tiến trình sidecar cascade-service (YC4).
#
# Đọc PID từ E-commerce-BE/cascade-service/.cascade.pid (do cascade_up.sh ghi).
# Gửi SIGTERM (để app.py flush snapshot_windows.jsonl — V-4/D2), chờ tối đa
# 15s, rồi SIGKILL nếu vẫn sống. Xoá PIDFILE sau khi dừng xong.
#
# Fallback: nếu không có PIDFILE, tìm tiến trình "python .../cascade-service/app.py"
# đang chạy và hỏi xác nhận trước khi kill (tránh giết nhầm).
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE="$(cd "$HERE/.." && pwd)"
PIDFILE="$SERVICE/.cascade.pid"

stop_pid() {
  local pid="$1" waited=0
  if ! kill -0 "$pid" 2>/dev/null; then
    echo "[cascade_down] PID $pid đã không còn sống."
    return 0
  fi
  echo "[cascade_down] SIGTERM -> PID $pid ..."
  kill -TERM "$pid" 2>/dev/null || true
  while kill -0 "$pid" 2>/dev/null && [ "$waited" -lt 15 ]; do
    sleep 1
    waited=$((waited + 1))
  done
  if kill -0 "$pid" 2>/dev/null; then
    echo "[cascade_down] vẫn sống sau 15s -> SIGKILL." >&2
    kill -KILL "$pid" 2>/dev/null || true
    sleep 1
  fi
  if kill -0 "$pid" 2>/dev/null; then
    echo "[cascade_down] LỖI: không dừng được PID $pid." >&2
    return 1
  fi
  echo "[cascade_down] đã dừng PID $pid."
  return 0
}

if [ -f "$PIDFILE" ]; then
  PID="$(cat "$PIDFILE" 2>/dev/null | tr -d '[:space:]')"
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    if stop_pid "$PID"; then
      rm -f "$PIDFILE"
      echo "[cascade_down] đã xoá $PIDFILE."
      exit 0
    fi
    exit 1
  fi
  echo "[cascade_down] PIDFILE tồn tại nhưng tiến trình không sống — xoá PIDFILE."
  rm -f "$PIDFILE"
fi

# Fallback: tìm tiến trình app.py của chính service này
MATCH="$(pgrep -f "cascade-service/app.py" | tr '\n' ' ' || true)"
if [ -z "${MATCH// }" ]; then
  echo "[cascade_down] không tìm thấy tiến trình sidecar nào."
  exit 0
fi
echo "[cascade_down] tìm thấy tiến trình: $MATCH"
echo "Gõ 'yes' để dừng các PID trên (mặc định: không làm gì):"
read -r answer || true
if [ "$answer" = "yes" ]; then
  # shellcheck disable=SC2086
  for p in $MATCH; do stop_pid "$p" || exit 1; done
else
  echo "[cascade_down] huỷ — không dừng gì."
fi
