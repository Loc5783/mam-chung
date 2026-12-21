# Triển khai Mầm Chung trên Render Free

Chạy chung giao diện web và API trên cùng một Web Service (cùng origin) để giữ cookie `refreshToken` ở chế độ `httpOnly`, `SameSite=Strict`, `Secure`.

## Cấu hình dịch vụ (`render.yaml`)

- **Runtime:** Node (`NODE_VERSION=24`)
- **Region:** Singapore
- **Plan:** Free
- **Build Command:** `npm ci --include=dev && npm run build`
- **Start Command:** `node scripts/render-server.cjs`
- **Health Check Path:** `/api/health`

## Biến môi trường trên Render

- `NODE_VERSION`: `24`
- `NODE_ENV`: `production`
- `TRUST_PROXY_HOPS`: `1` (sau reverse proxy trực tiếp của Render)
- `CORS_ORIGIN`: địa chỉ HTTPS thực tế của dịch vụ (ví dụ `https://mam-chung.onrender.com`, không có dấu `/` cuối)
- `JWT_SECRET`: chuỗi ngẫu nhiên tối thiểu 32 ký tự (hoặc `generateValue: true` trong Blueprint)
- `MONGODB_URI`: chuỗi kết nối MongoDB Atlas riêng (replica set, database `mam_chung`), chỉ cấu hình trong Render Dashboard, không lưu vào Git
- `REGISTRATION_OPEN`: mặc định đặt `false` ở production

## Tạo tài khoản đầu tiên với `REGISTRATION_OPEN`

1. Trong Render Dashboard → **Environment**, đặt tạm `REGISTRATION_OPEN=true` và lưu để dịch vụ khởi động lại.
2. Mở `<CORS_ORIGIN>/register` trên trình duyệt và tạo tài khoản cá nhân của bạn.
3. Quay lại Render Dashboard → **Environment**, đổi `REGISTRATION_OPEN=false` và lưu để khóa hoàn toàn cổng đăng ký (`POST /api/auth/register` sẽ trả `403 REGISTRATION_CLOSED`).

## Lưu ý vận hành

- **MongoDB Atlas:** chỉ mở IP Access List cho các địa chỉ IP outbound của Render, không dùng IP máy cá nhân.
- **Gói Render Free tự ngủ khi không có truy cập:** bản rút gọn đã gỡ bỏ hoàn toàn các tác vụ chạy nền theo phút, nên việc container ngủ và thức dậy theo request HTTP không làm trễ hay sót bất kỳ nghiệp vụ nào (kỳ lặp tiếp theo của việc cần làm được sinh ngay tại thời điểm bạn bấm hoàn thành).
- Không tự động đẩy dữ liệu demo local lên Atlas.
