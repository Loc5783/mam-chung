# Mầm Chung

Ứng dụng web cá nhân giúp theo dõi gọn nhẹ ba nhu cầu hằng ngày trên cùng một nơi:

1. **Sổ chi tiêu (`/finance`)**: một sổ thu/chi duy nhất theo VND nguyên, mục tiêu tiết kiệm có lịch sử góp/hoàn tác, và báo cáo 6 hoặc 12 tháng.
2. **Tập luyện (`/fitness`)**: lịch tập 5 tuần, lưu trọn buổi tập tạ nhiều bài trong một lần, theo dõi cân nặng và số đo các vòng cơ thể, lịch sử theo tuần và biểu đồ tiến độ/kỷ lục. Phần chạy bộ đã bỏ khỏi giao diện; API và dữ liệu cũ vẫn giữ.
3. **Việc cần làm (`/tasks`)**: thêm nhanh, lọc **Hôm nay** / **Tất cả** / **Đã xong**, đánh dấu quan trọng và lặp lại hằng ngày/tuần/tháng không tạo dồn kỳ quá hạn.

Trang **Tổng quan (`/`)** ghép nhanh tình hình thu chi tháng, việc hôm nay/quá hạn và nhịp tập luyện trong tuần. Chạm vào **Bé Mầm** ở đó để ghi hộ: gõ một câu như "ăn trưa 45k, mai mua sữa", AI điền sẵn các thẻ, bấm **Lưu** mới ghi. Trang **Cài đặt (`/settings`)** quản lý tên hiển thị, múi giờ IANA, đổi mật khẩu, xóa tài khoản và cài đặt PWA.

## Công nghệ

- **Backend (`apps/api`)**: Node.js 24 LTS, Express 4, TypeScript, Mongoose 8 (MongoDB replica set + multi-document transactions), Zod 3, Jest + Supertest. Kiến trúc phân lớp OOP/SOLID (`routes` → `controller` → `service` → `repository`).
- **Frontend (`apps/web`)**: React 18, Vite, TypeScript, TanStack Query, Zustand, Recharts, PWA.

## Chạy ngay trên máy (không cần Docker)

Yêu cầu Node.js 24 LTS và npm:

```powershell
npm ci
npm run dev
```

- Web mở tại **http://127.0.0.1:5180** (có thể đổi cổng bằng biến `WEB_PORT`) và vào thẳng, không cần đăng nhập.
- Tài khoản được mở là email ghi trong `.local/owner-email` (hoặc biến `LOCAL_USER_EMAIL`), chưa có thì tự tạo. Ở chế độ này web và API chỉ nghe trên `127.0.0.1`; bản production từ chối `LOCAL_USER_EMAIL` và vẫn yêu cầu đăng nhập.
- API lắng nghe tại `http://127.0.0.1:4000`, tài liệu Swagger tại `http://127.0.0.1:4000/api/docs`.
- Lần chạy đầu tự tải binary MongoDB 7.0.14 và khởi tạo replica set loopback tại cổng `27118`. Dữ liệu giữ trong `.local/data`, khóa JWT phát triển tự sinh trong `.local/jwt-secret` (đều nằm ngoài Git và Docker build context). Có thể đặt `MONGOMS_DOWNLOAD_DIR` để dùng lại binary MongoDB đã tải.

## Bé Mầm ghi hộ bằng AI

Đặt `GEMINI_API_KEY=` trong `apps/api/.env` (file này không vào Git) rồi khởi động lại để dùng Gemini. Không có khóa thì máy chủ dùng Claude theo đăng nhập `ant auth login` hoặc `ANTHROPIC_API_KEY`. Ở gói Gemini miễn phí, Google có thể đọc câu đã gửi.

## Dữ liệu demo trên máy phát triển

Khi `npm run dev` đang chạy, mở cửa sổ dòng lệnh thứ hai:

```powershell
npm run seed:demo:local
```

- Chỉ kết nối địa chỉ loopback `http://127.0.0.1:4000/api` và từ chối chạy nếu `/api/health` không ở chế độ `development: true`.
- Tạo đúng **một** tài khoản mẫu `minh.demo@mamchung.test` (mật khẩu mẫu dùng riêng cho local: `DemoMam2026!`) cùng vài khoản thu/chi, mục tiêu tiết kiệm, buổi tập tạ, buổi chạy bộ, cân nặng và việc cần làm.
- Để xem dữ liệu mẫu, chạy web với `$env:LOCAL_USER_EMAIL = "minh.demo@mamchung.test"`.
- Chạy lại nhiều lần không nhân đôi dữ liệu và không bao giờ xóa hay ghi đè tài khoản có sẵn.

## Đóng/mở đăng ký bằng `REGISTRATION_OPEN`

Ứng dụng hướng tới một người dùng nên việc mở cổng đăng ký được điều khiển bằng biến môi trường `REGISTRATION_OPEN` (nhận `true`, `1`, `false`, `0`):

- **Development / Test**: mặc định `true` (cho phép đăng ký tài khoản thử nghiệm).
- **Production (`NODE_ENV=production`)**: mặc định **`false`**. Khi đóng, `GET /api/auth/registration-status` trả `{ "open": false }` và `POST /api/auth/register` từ chối với mã `403 REGISTRATION_CLOSED`.
- **Quy trình tạo tài khoản đầu tiên trên server thật**:
  1. Đặt tạm `REGISTRATION_OPEN=true` trong `.env.production` (hoặc biến môi trường trên Render), khởi động/deploy dịch vụ.
  2. Truy cập `/register` để tạo tài khoản cá nhân của bạn.
  3. Đặt lại `REGISTRATION_OPEN=false` và khởi động lại dịch vụ để khóa cổng đăng ký.

## Đặt lại mật khẩu qua dòng lệnh

Ứng dụng không gửi email ra ngoài và không có trang quản trị trên web. Khi quên mật khẩu, đặt lại trực tiếp trên máy chủ bằng CLI:

```powershell
# Môi trường local/dev
npm run admin:reset-password -- --email <email_nguoi_dung>
```

```sh
# Môi trường Docker Compose production
docker compose --env-file .env.production -f docker-compose.prod.yml exec api node apps/api/dist/scripts/admin-reset-password.js --email <email_nguoi_dung>
```

Lệnh sinh mật khẩu tạm ngẫu nhiên (CSPRNG), băm bcrypt cost 12, thu hồi toàn bộ phiên cũ và chỉ in mật khẩu tạm ra màn hình terminal đúng một lần. Sau khi đăng nhập, hãy vào **Cài đặt** để đổi sang mật khẩu riêng.

## Chạy qua Docker Compose

### Development

```powershell
Copy-Item .env.example .env
# Thay JWT_SECRET bằng chuỗi ngẫu nhiên tối thiểu 32 ký tự
docker compose up --build
```

Web chạy tại `http://localhost:8080`, API/Swagger tại `http://localhost:4000/api/docs`.

### Production tự quản (`docker-compose.prod.yml`)

`docker-compose.prod.yml` là cấu hình độc lập (Caddy HTTPS → nginx → API → MongoDB replica set có xác thực + dịch vụ sao lưu định kỳ kèm oplog và SHA-256):

```sh
node scripts/prepare-production.cjs app.tenmiencuaban.vn ban@tenmiencuaban.vn
docker compose --env-file .env.production -f docker-compose.prod.yml config --quiet
docker compose --env-file .env.production -f docker-compose.prod.yml up --build -d
```

Xem hướng dẫn chi tiết tại [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), checklist vận hành tại [docs/GO_LIVE_CHECKLIST.md](docs/GO_LIVE_CHECKLIST.md) và hướng dẫn Render Free tại [docs/DEPLOY_RENDER_FREE.md](docs/DEPLOY_RENDER_FREE.md).

## Kiểm thử và kiểm tra chất lượng

```powershell
npm run lint
npm test
npm run build
npm run check:pwa
npm run check:headers
npm run test:ops
npm run format:check
```

- `npm test` chạy toàn bộ unit test và integration test (dùng `MongoMemoryReplSet` cô lập, không chạm dữ liệu local; bắt buộc coverage service ≥ 80% trên cả statements, branches, functions và lines).
- `npm run test:workflows` chạy riêng 4 luồng tích hợp HTTP đầu-cuối trong `apps/api/src/tests/workflows.test.ts`.
- `npm run qa:local` (sau khi `npm run build`) mở môi trường duyệt web QA tạm thời tách biệt hoàn toàn với `.local/data` tại `http://localhost:5174/register` (API `4001`, MongoDB `27119`); gõ `q` rồi Enter để dừng và tự dọn database tạm.

## Tài liệu

- [_ai/RULES.md](_ai/RULES.md): luật chung khi nhiều AI cùng làm dự án; bảng việc ở [_ai/TASKS.md](_ai/TASKS.md).
- [docs/API.md](docs/API.md): hợp đồng HTTP API chi tiết của toàn bộ hệ thống.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): triển khai Docker Compose production, sao lưu/khôi phục và vận hành.
- [docs/DEPLOY_RENDER_FREE.md](docs/DEPLOY_RENDER_FREE.md): cấu hình chạy một dịch vụ trên Render Free + MongoDB Atlas.
- [docs/GO_LIVE_CHECKLIST.md](docs/GO_LIVE_CHECKLIST.md): các bước đưa ứng dụng lên máy chủ thật.
- `docs/archive/`: tài liệu cũ, gồm các giai đoạn trước khi rút gọn và các thiết kế, kế hoạch đã làm xong.
