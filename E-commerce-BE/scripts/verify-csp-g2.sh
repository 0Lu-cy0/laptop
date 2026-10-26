#!/usr/bin/env bash
# G2 (list A) — kiểm chứng header Content-Security-Policy do BE phục vụ.
# DÙNG Ở ĐỢT 2, khi BE đã chạy (đợt này KHÔNG chạy BE server): điều phối viên
# chạy:  ./scripts/verify-csp-g2.sh [BASE_URL]   (mặc định http://localhost:3052)
# Thoát 0 = mọi assert pass; thoát != 0 = in rõ directive nào thiếu/sai.
# Không cần MySQL/Redis sống để đọc header: chỉ cần BE trả response HTTP.
set -u

BASE_URL="${1:-http://localhost:3052}"
PATH_HIT="${2:-/}"

# --- Lấy header (theo redirect nếu có; trang / do BE phục vụ, kể cả khi chưa có FE build) ---
HEADERS="$(curl -sS -L -D - -o /dev/null --max-time 15 "${BASE_URL}${PATH_HIT}" 2>&1)" \
  || { echo "FAIL: không lấy được response từ ${BASE_URL}${PATH_HIT}"; echo "$HEADERS"; exit 1; }

CSP="$(printf '%s\n' "$HEADERS" | grep -i '^content-security-policy:' | tail -n 1 | cut -d: -f2- | tr -d '\r' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
# Lưu ý: KHÔNG dùng xargs để trim — xargs lột dấu nháy đơn, biến 'self' thành self
# và làm sai mọi assert token có nháy.
if [ -z "$CSP" ]; then
  echo "FAIL: response không có header content-security-policy"
  printf '%s\n' "$HEADERS"
  exit 1
fi
echo "CSP: $CSP"

# --- Tách directive thành từng dòng "name value..." để assert theo tên (không phụ thuộc thứ tự) ---
get_directive() { # $1 = tên directive, in ra phần value ("" nếu directive bare như upgrade-insecure-requests)
  printf '%s' "$CSP" | tr ';' '\n' | sed 's/^[[:space:]]*//' \
    | awk -v name="$1" '$1 == name { $1=""; sub(/^ /, ""); print }'
}
has_token() { # $1 = directive, $2 = token cần có trong value
  local value; value="$(get_directive "$1")"
  case " $value " in *" $2 "*) return 0;; *) echo "FAIL: directive '$1' thiếu token '$2' (hiện có: '$value')"; return 1;; esac
}
has_directive() { # $1 = directive, chỉ cần directive xuất hiện (kể cả bare)
  if printf '%s' "$CSP" | tr ';' '\n' | sed 's/^[[:space:]]*//' | awk '$1 == name {found=1} END {exit !found}' name="$1"; then
    return 0
  else echo "FAIL: thiếu directive '$1'"; return 1; fi
}

FAIL=0
# 1) Hai directive mới của G2
has_token "img-src" "'self'"                                    || FAIL=1
has_token "img-src" "data:"                                     || FAIL=1
has_token "img-src" "https://*.tile.openstreetmap.org"          || FAIL=1
has_token "connect-src" "'self'"                                || FAIL=1
has_token "connect-src" "https://nominatim.openstreetmap.org"   || FAIL=1
# 2) Các directive mặc định của helmet 8.1.0 còn nguyên (xem getDefaultDirectives
#    trong node_modules/helmet/index.mjs — script này assert đúng bộ đó)
has_token "default-src" "'self'"        || FAIL=1
has_token "base-uri" "'self'"           || FAIL=1
has_token "font-src" "'self'"           || FAIL=1
has_token "font-src" "https:"           || FAIL=1
has_token "font-src" "data:"            || FAIL=1
has_token "form-action" "'self'"        || FAIL=1
has_token "frame-ancestors" "'self'"    || FAIL=1
has_token "object-src" "'none'"         || FAIL=1
has_token "script-src" "'self'"         || FAIL=1
has_token "script-src-attr" "'none'"    || FAIL=1
has_token "style-src" "'self'"          || FAIL=1
has_token "style-src" "https:"          || FAIL=1
has_token "style-src" "'unsafe-inline'" || FAIL=1
has_directive "upgrade-insecure-requests" || FAIL=1
# 3) Không nới quá tay: img-src/connect-src không chứa '*' trần hay 'unsafe-inline'
for d in img-src connect-src; do
  v="$(get_directive "$d")"
  case " $v " in *" * "*) echo "FAIL: directive '$d' chứa '*' trần: '$v'"; FAIL=1;; esac
  case " $v " in *" 'unsafe-inline' "*) echo "FAIL: directive '$d' chứa 'unsafe-inline': '$v'"; FAIL=1;; esac
done

if [ "$FAIL" -ne 0 ]; then echo "RESULT: FAIL"; exit 1; fi
echo "RESULT: PASS — đủ 2 directive mới G2 + toàn bộ defaults helmet 8.1.0 còn nguyên"
