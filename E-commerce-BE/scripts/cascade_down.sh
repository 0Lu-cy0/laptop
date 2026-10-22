#!/usr/bin/env bash
# scripts/cascade_down.sh — Dung sidecar cham diem cascade (SIGTERM de flush snapshot).
set -euo pipefail

BE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PIDFILE="$BE_DIR/logs/cascade-service.pid"

if [ -f "$PIDFILE" ]; then
  PID="$(cat "$PIDFILE")"
  if kill -0 "$PID" 2>/dev/null; then
    echo "[cascade_down] SIGTERM pid $PID..."
    kill -TERM "$PID"
    for i in $(seq 1 10); do
      kill -0 "$PID" 2>/dev/null || break
      sleep 1
    done
    if kill -0 "$PID" 2>/dev/null; then
      echo "[cascade_down] van chay sau 10s — SIGKILL" >&2
      kill -KILL "$PID" || true
    fi
    echo "[cascade_down] da dung"
  else
    echo "[cascade_down] pid $PID khong con chay"
  fi
  rm -f "$PIDFILE"
else
  echo "[cascade_down] khong co pidfile — thu pkill"
  pkill -f "cascade-service/app.py" || echo "[cascade_down] khong tim thay tien trinh sidecar"
fi
