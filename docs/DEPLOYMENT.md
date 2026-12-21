# Chuẩn bị và vận hành bản triển khai Mầm Chung

Hướng dẫn triển khai độc lập bằng Docker Compose cho ứng dụng Mầm Chung (một người dùng: sổ chi tiêu, tiết kiệm, báo cáo, tập luyện và việc cần làm).

## Kiến trúc

`Internet → Caddy (HTTPS tự động) → nginx (web/PWA) → API (Node.js 24 LTS) → MongoDB 7.0 replica set có xác thực`

- Chỉ Caddy mở cổng `80/443` ra ngoài; MongoDB và API nằm trong mạng Docker nội bộ (`internal: true`), không mở cổng công khai.
- `docker-compose.prod.yml` là file **độc lập**, tuyệt đối không ghép chung với `docker-compose.yml` của môi trường phát triển. File `.github/compose-syntax.yml` chỉ dùng cho kiểm tra cú pháp CI.

## 1. Chuẩn bị máy chủ

- Máy chủ Linux cài Docker Engine và Docker Compose, mở tường lửa cho cổng `22` (SSH giới hạn quản trị), `80` và `443`.
- Trỏ bản ghi DNS `A` (và `AAAA` nếu dùng IPv6; xóa `AAAA` nếu không cấu hình IPv6) của tên miền về IP máy chủ trước khi khởi động Caddy.
- Đưa mã nguồn đã commit lên máy chủ bằng `git clone` hoặc `git archive`; không sao chép `node_modules`, `.local`, `.env` hay dữ liệu demo lên máy chủ thật.

## 2. Tạo file cấu hình bí mật `.env.production`

Chạy từ thư mục gốc dự án (thay tên miền và email liên hệ chứng chỉ TLS bằng thông tin thực):

```sh
node scripts/prepare-production.cjs app.tenmiencuaban.vn ban@tenmiencuaban.vn
```

Nếu máy chủ chưa cài sẵn Node.js 24 trên host, có thể chạy qua container Node chính thức:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work node:24-bookworm-slim node scripts/prepare-production.cjs app.tenmiencuaban.vn ban@tenmiencuaban.vn
```

- Lệnh sinh file `.env.production` (quyền `0600`, không ghi đè file cũ, không in khóa bí mật ra màn hình) với `JWT_SECRET`, ba mật khẩu MongoDB độc lập (`MONGO_ROOT_PASSWORD`, `MONGO_APP_PASSWORD`, `MONGO_BACKUP_PASSWORD`), `BACKUP_INTERVAL_SECONDS=86400` và **`REGISTRATION_OPEN=false`**.

## 3. Kiểm tra, khởi động và tạo tài khoản cá nhân

### Bước 3.1 — Khởi động hệ thống

```sh
docker compose --env-file .env.production -f docker-compose.prod.yml config --quiet
docker compose --env-file .env.production -f docker-compose.prod.yml up --build -d
docker compose --env-file .env.production -f docker-compose.prod.yml ps
```

Kiểm tra tình trạng sẵn sàng:

```sh
curl -fsS https://app.tenmiencuaban.vn/healthz
curl -fsS https://app.tenmiencuaban.vn/api/health
```

- Ở `NODE_ENV=production`, `/api/health` chỉ trả `{ "status": "ok" }` (mã `200` khi kết nối MongoDB tốt, `503` khi chưa sẵn sàng) và `/api/docs` mặc định tắt (`404`, chỉ mở khi đặt `ENABLE_API_DOCS=true`).

### Bước 3.2 — Mở đăng ký tạo tài khoản rồi khóa lại (`REGISTRATION_OPEN`)

Ở production, cổng đăng ký mặc định đóng (`REGISTRATION_OPEN=false`, trả `403 REGISTRATION_CLOSED`). Để tạo tài khoản của bạn lần đầu:

1. Mở `.env.production`, sửa dòng `REGISTRATION_OPEN=true`, rồi cập nhật container `api`:
   ```sh
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d api
   ```
2. Truy cập `https://app.tenmiencuaban.vn/register` để tạo tài khoản.
3. Ngay sau khi đăng ký xong, đổi lại `REGISTRATION_OPEN=false` trong `.env.production` và áp dụng lại:
   ```sh
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d api
   ```
4. Kiểm tra `https://app.tenmiencuaban.vn/api/auth/registration-status` trả về `{"open":false}`.

## 4. Sao lưu định kỳ

Dịch vụ `backup` tự động chụp full dump replica set kèm `--oplog`, nén gzip và ghi mã băm `.sha256` + `last-success.json` theo chu kỳ `BACKUP_INTERVAL_SECONDS` (mặc định 24 giờ).

- Chạy sao lưu thủ công:
  ```sh
  docker compose --env-file .env.production -f docker-compose.prod.yml run --rm --no-deps backup node /ops/backup.cjs
  ```
- Theo dõi bản sao lưu:
  ```sh
  docker compose --env-file .env.production -f docker-compose.prod.yml ps backup
  cat backups/last-success.json
  ```
- File `.archive.gz` trên ổ đĩa chưa mã hóa; hãy mã hóa và đồng bộ bản sao ra kho lưu trữ ngoài máy chủ để phòng sự cố hỏng ổ đĩa.

## 5. Diễn tập khôi phục vào môi trường cách ly

Luôn thử khôi phục vào container `mongo-restore` cách ly, không ghi đè trực tiếp lên database đang chạy:

```sh
export RESTORE_FILE=mam-chung-20261221T000000000Z-aabbccdd.archive.gz
docker compose -f infra/restore-check.yml config --quiet
docker compose -f infra/restore-check.yml build restore
docker compose -f infra/restore-check.yml up -d mongo-restore
docker compose -f infra/restore-check.yml run --rm restore
```

Sau khi kiểm tra dữ liệu trong `mongo-restore`, dừng project thử nghiệm `infra/restore-check.yml`. Tuyệt đối không chạy `down -v` trên project production `docker-compose.prod.yml`.

## 6. Quên mật khẩu và đặt lại mật khẩu qua CLI

Ứng dụng không có trang quản trị trên web và không gửi email qua bên thứ ba. Khi cần đặt lại mật khẩu tài khoản, chạy lệnh CLI trực tiếp trên máy chủ:

```sh
# Trên máy chủ Production
docker compose --env-file .env.production -f docker-compose.prod.yml exec api node apps/api/dist/scripts/admin-reset-password.js --email <email_nguoi_dung>
```

```powershell
# Trên máy phát triển (Local/Dev)
npm run admin:reset-password -- --email <email_nguoi_dung>
```

- Lệnh sinh mật khẩu tạm ngẫu nhiên (CSPRNG, ≥ 16 ký tự), băm bằng bcrypt cost 12, mở khóa nếu tài khoản đang bị tạm khóa do nhập sai nhiều lần, thu hồi toàn bộ phiên đăng nhập cũ và chỉ hiển thị mật khẩu tạm một lần duy nhất trên terminal.
- Sau khi đăng nhập bằng mật khẩu tạm, mở mục **Cài đặt** trên giao diện web để đổi sang mật khẩu mới.
