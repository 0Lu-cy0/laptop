# cascade-service — sidecar chấm điểm cascade v4.1 (YC4)

Dịch vụ Python độc lập: nhận event request từ middleware Express (`cascadeScoring`),
chấm online trên cửa sổ trượt 20 request của phiên khách hàng sau đăng nhập,
trả quyết định `SAFE` / `WARN` / `BLOCK` / `ERROR`.

- Kiến trúc: stdlib `http.server` **đơn luồng** (ADR D1/D2 — serialize theo thứ tự đến).
- Không chạm Redis/MySQL: mọi IO do middleware Node thực hiện từ decision trả về.
- Artifact nạp MỘT LẦN lúc khởi động, xác thực sha256 với `freeze_manifest_v4.json`
  (FV-1/D4). Đổi artifact = triển khai lại + qua cổng YC3 — không train lại ở đây.

## Yêu cầu

- Python 3.12, venv `~/workspace/nckh/venv` (đúng `requirements.txt`:
  numpy 2.5.3, scikit-learn 1.9.1, torch 2.14.1+cpu — khớp freeze manifest).
- Thư mục `models/` chứa 6 file (xem Ghi chú về `endpoint_map.json` bên dưới).

## Khởi động / dừng

```bash
# Từ E-commerce-BE/
bash scripts/cascade_up.sh      # kiểm tra hash artifact trước (FV-1), rồi chạy nền
bash scripts/cascade_down.sh    # dừng (SIGTERM -> flush snapshot rồi thoát)
```

Biến môi trường (đặt trước khi chạy `cascade_up.sh` hoặc `app.py` trực tiếp):

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `CASCADE_MODE` | `full` | `full` \| `saving` — sai giá trị = từ chối khởi động |
| `CASCADE_PORT` | `3053` | cổng lắng nghe |
| `CASCADE_HOST` | `127.0.0.1` | địa chỉ bind |
| `NCKH_VENV` | `$HOME/workspace/nckh/venv` | venv Python (dùng trong `cascade_up.sh`) |
| `NCKH_SIDECAR_PORT` | `8123` | cổng `cascade_up.sh` truyền cho app (ghi đè `CASCADE_PORT`) |

Chạy trực tiếp (không qua script):

```bash
~/workspace/nckh/venv/bin/python E-commerce-BE/cascade-service/app.py
```

## Health check

```bash
curl -s http://127.0.0.1:3053/v1/health | python3 -m json.tool
```

Trường quan trọng: `status`, `models_loaded` (true), `hashes_ok` (true),
`mode`, `model_version` (`cascade_v4.1`), `artifact_version`,
`versions` (python/sklearn/torch/numpy),
`counters` (`unk_endpoint` / `not_found_endpoint` tăng đột biến = tín hiệu
lệch schema log, FV-3 — khi đó ngừng chấm, giữ ghi log).

## API

- `POST /v1/event` — body `{event: {ts, unix, lsid, auth, user_id, role, method,
  path, endpoint, status, duration_ms, ip, ua, device}}`.
  Trả `{scored, reason?, session_id?, s1?, s2?, level?, decision?, mode?,
  model_version?, latency_ms?}` hoặc `{error, code, retryable}`.
  Timeout phía middleware: 2000 ms (SPEC §S2–S7).
- `GET /v1/health` — như trên.

## Log

- stderr của tiến trình: `[cascade-service] ...` (khởi động, hash mismatch,
  snapshot, SIGTERM).
- `E-commerce-BE/logs/cascade-service.log` khi chạy qua `cascade_up.sh`.
- Quyết định chấm: do middleware Node ghi vào `E-commerce-BE/logs/nckh_decisions.jsonl`
  (sidecar không tự ghi decision).

## Rollback

`NCKH_CASCADE_ENABLED=false` + restart backend → middleware bỏ qua mọi chấm,
`requestLogger` vẫn ghi bình thường (< 60 giây, TC-16). Sidecar là tiến trình
độc lập: `bash scripts/cascade_down.sh` là xong. Cờ `stepup_required` tồn đọng:
TTL 24h tự hết, admin gỡ tay ở `/admin/security`.

## Giới hạn đã biết (không mở rộng phạm vi YC4)

- A3: đơn luồng — đủ cho demo; tắc nghẽn khi > ~50 req/s chấm.
- V-10: race BLOCK vừa gắn cờ nhưng user đã vào checkout trước đó vài ms —
  không claim real-time tuyệt đối; phiên tấn công kéo dài nhiều request vẫn bị
  chặn ở lần checkout tiếp theo.
- RC-7: nút Ban thủ công đổi `status` user thành `blocked` qua API sẵn có của
  testbed (`PUT /api/users/admin/users/:id/status`); **không revoke token đang
  sống** của user bị ban.
- SKEW-1 (khai báo trung thực): `GET /api/payment/momo/return` (#57) lúc train
  (converter) bị loại khỏi chuỗi, lúc serve giữ trong chuỗi làm ngữ cảnh theo
  quyết định làm việc trong endpoint map — xem `work/yc4/logs/wfinish_evidence.md` §B1.

## Ghi chú về `models/endpoint_map.json`

`app.py` **bắt buộc** đọc `models/endpoint_map.json` lúc khởi động (ánh xạ
endpoint → id, tập chấm 24, tập nhạy cảm, `admin_set`). File này hiện KHÔNG có
trong File Mutation Manifest §3 v1.1 của SPEC (finding đã báo điều phối viên —
xem `work/yc4/logs/wfinish_evidence.md` §B2; không tự thêm/xoá khỏi manifest).
Không xoá file này khi dọn `models/`.
