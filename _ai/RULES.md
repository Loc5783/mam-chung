# Luật chung cho mọi AI

Đây là luật chung duy nhất. Chỉ chủ dự án sửa file này và 3 file `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`.

## Dự án

Mầm Chung là web cá nhân cho một người dùng: sổ chi tiêu, tập luyện, việc cần làm, và Bé Mầm ghi hộ bằng AI.

- `apps/web`: giao diện (React 18, Vite, TypeScript).
- `apps/api`: máy chủ (Node 24, Express 4, MongoDB qua Mongoose 8, TypeScript).
- `docs/`: tài liệu đang dùng. `docs/API.md` mô tả API. `docs/archive/` là tài liệu cũ.
- `scripts/`, `infra/`: chạy trên máy, sao lưu, đưa lên mạng.

## Cách chạy

- `npm ci` để cài lần đầu.
- `npm run dev` mở web ở http://127.0.0.1:5180. **Trong thư mục `E:\mam-chung`, bản này dùng dữ liệu thật.** Không thêm, sửa, xóa dữ liệu ở đó để thử.
- Muốn thử với dữ liệu tạm: `npm run build`, rồi `npm run qa:local`, mở http://localhost:5174/register. Gõ `q` rồi Enter để dừng.

## Cách test

- `npm test`: toàn bộ test, dùng cơ sở dữ liệu tạm, không đụng dữ liệu thật.
- `npm run lint`, `npm run build`, `npm run format:check`.
- Chạy một file: `npm test -w @mam-chung/api -- <đường dẫn> --coverage=false` hoặc `npm test -w @mam-chung/web -- <đường dẫn>`.
- Đừng chạy `npm run build` cùng lúc với test giao diện: máy quá tải làm vài bài báo lỗi giả. Test lỗi thì chạy riêng lại một lần trước khi kết luận.
- Trước khi nhắn "xong", cả bốn lệnh `npm test`, `lint`, `build`, `format:check` phải đạt.

## Quyền sửa

- AI được giao chỉ sửa file ghi ở mục "Được sửa" trong spec.
- Claude sửa `TASKS.md`, `DECISIONS.md` và spec. AI làm task được ghi thêm vào mục "Ghi chú" trong spec của task đó.
- Không ai đụng vào `.local/` (dữ liệu thật, bản sao lưu, khóa bí mật) và các file `.env`. Không in mật khẩu hay API key.
- Không AI nào tự đọc `_ai/archive/` và `docs/archive/`, trừ khi chủ dự án bảo.
- Không xóa file, không cài thêm thư viện, không gộp vào nhánh chính, không push khi chủ dự án chưa cho phép.
- Repo này công khai: không ghi thông tin cá nhân hay số liệu thật vào code, spec, commit.

## Quy trình một task

Nhánh chính là `main`.

1. Claude viết `_ai/tasks/<task>/spec.md` từ mẫu `_ai/tasks/_MAU/spec.md` và commit vào nhánh chính.
2. Tạo nhánh cho task từ nhánh chính, tên như `task-01-ten-ngan`.
3. AI làm theo spec. Xong bước nào commit bước đó: `task-01 bước 1/3: ...`.
4. Làm xong thì nhắn "xong", không viết báo cáo.
5. AI khác chạy test rồi review. Người review không sửa file, chỉ liệt kê lỗi kèm file và dòng.
6. Chủ dự án duyệt.
7. Gộp vào nhánh chính, chuyển DONE trong `TASKS.md`, chuyển thư mục task vào `_ai/archive/`.

Việc nhỏ chủ dự án nhờ thẳng thì làm luôn, không cần tạo task.

## Làm chung

- Không ai tự review code của mình.
- Hai AI không cùng sửa một thư mục một lúc. Muốn chạy song song thì mỗi AI một worktree.
- Mỗi lúc chỉ một AI chạy `npm run dev`, vì các bản dùng chung cổng 4000 và 27118. Chạy test song song thì được.
- Worktree mới không có `node_modules`, `.local/`, `.env` và ảnh bài tập. Chạy `npm ci`, đừng chép `.local/` hay `.env` sang.
- Kế hoạch mới viết trong `_ai/tasks/`, không viết vào `docs/superpowers/`.

## Khi một AI bị ngắt giữa chừng

1. Dừng hẳn AI cũ.
2. Giữ nguyên code dở, không hoàn tác.
3. Xem `git log`, `git status`, `git diff`.
4. Chạy test.
5. Đổi người làm trong `TASKS.md` (Claude hoặc chủ dự án đổi).
6. Làm tiếp từ bước đang dở.

Nếu Claude bị ngắt: AI khác đọc file này và `TASKS.md` để điều phối tạm, khi chủ dự án yêu cầu.
