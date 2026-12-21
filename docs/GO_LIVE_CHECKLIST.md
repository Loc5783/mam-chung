# Checklist Go-Live: Đưa Mầm Chung lên máy chủ thật

Hướng dẫn từng bước ngắn gọn để tự triển khai bản Mầm Chung một người dùng trên VPS Linux với Docker Compose và HTTPS tự động qua Caddy.

---

## Bước 1: Bảo vệ kho mã nguồn GitHub

1. Bật xác thực hai yếu tố (**2FA**) cho tài khoản GitHub.
2. Trong **Settings → Code security**, bật **Secret scanning**, **Push protection** và **Dependabot alerts**.
3. Bảo vệ nhánh chính (**Branch protection**): yêu cầu workflow CI xanh trước khi gộp.

---

## Bước 2: Chuẩn bị VPS và DNS

1. Chọn VPS Linux (Ubuntu 24.04 LTS / Debian 12, khuyến nghị từ 1–2 vCPU, 2 GB RAM).
2. Trỏ bản ghi DNS `A` của tên miền (ví dụ `app.tenmiencuaban.vn`) về IPv4 của VPS. Nếu không dùng IPv6, xóa bản ghi `AAAA` để tránh lỗi cấp chứng chỉ Let's Encrypt.
3. Mở đúng 3 cổng tường lửa trên VPS:
   ```sh
   ufw allow 22/tcp
   ufw allow 80/tcp
   ufw allow 443/tcp
   ufw enable
   ```

---

## Bước 3: Cài đặt Docker và tải mã nguồn

```sh
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

git clone https://github.com/Loc5783/mam-chung.git
cd mam-chung
```

---

## Bước 4: Sinh cấu hình bí mật `.env.production`

```sh
node scripts/prepare-production.cjs app.tenmiencuaban.vn ban@tenmiencuaban.vn
```

File `.env.production` được tạo với quyền `0600`, chứa các khóa/mật khẩu ngẫu nhiên độc lập và mặc định đặt **`REGISTRATION_OPEN=false`**.

---

## Bước 5: Khởi động hệ thống và kiểm tra an ninh

```sh
docker compose --env-file .env.production -f docker-compose.prod.yml config --quiet
docker compose --env-file .env.production -f docker-compose.prod.yml up --build -d
docker compose --env-file .env.production -f docker-compose.prod.yml ps
```

Kiểm tra nhanh từ bên ngoài:

```sh
curl -fsS https://app.tenmiencuaban.vn/api/health
# Kết quả mong đợi: {"status":"ok"}

curl -sI https://app.tenmiencuaban.vn
# Đảm bảo có Strict-Transport-Security, Content-Security-Policy, X-Frame-Options: DENY, X-Content-Type-Options: nosniff
```

---

## Bước 6: Mở đăng ký tạo tài khoản rồi đóng lại (`REGISTRATION_OPEN`)

1. Sửa `REGISTRATION_OPEN=true` trong `.env.production` rồi nạp lại `api`:
   ```sh
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d api
   ```
2. Mở `https://app.tenmiencuaban.vn/register`, tạo tài khoản cá nhân của bạn và cài ứng dụng PWA lên điện thoại/máy tính nếu cần.
3. Đổi lại `REGISTRATION_OPEN=false` trong `.env.production` và nạp lại `api`:
   ```sh
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d api
   ```
4. Mở `https://app.tenmiencuaban.vn/api/auth/registration-status` để xác nhận kết quả `{"open":false}`.

---

## Bước 7: Đặt lại mật khẩu và diễn tập sao lưu

- **Khi quên mật khẩu**, chạy lệnh CLI trực tiếp trên VPS (không cần trang quản trị web):
  ```sh
  docker compose --env-file .env.production -f docker-compose.prod.yml exec api node apps/api/dist/scripts/admin-reset-password.js --email <email_cua_ban>
  ```
- **Kiểm tra sao lưu và khôi phục cách ly:**
  ```sh
  docker compose --env-file .env.production -f docker-compose.prod.yml run --rm --no-deps backup node /ops/backup.cjs
  cat backups/last-success.json
  ```
  Thực hiện diễn tập khôi phục định kỳ với `infra/restore-check.yml` theo hướng dẫn tại [docs/DEPLOYMENT.md](DEPLOYMENT.md) và lưu bản sao đã mã hóa ra ngoài VPS.
