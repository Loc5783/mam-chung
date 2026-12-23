# task-07: Bấm giờ cho từng việc

Người làm: Codex. Review: Gemini. Nhánh: `task-07-bam-gio-viec`. Thư mục làm: `E:\mam-chung-codex`.

Task-05 và task-06 đã gộp vào `main`, nhánh này tạo từ đó.

## Cần làm

Mỗi việc có nút ▶ để bấm giờ. Đồng hồ lật ở góc phải hiện thêm tên việc và thời gian đang chạy. Việc có đặt thời gian dự kiến thì đếm ngược và báo khi hết giờ; không đặt thì đếm tiến. Web nhớ mỗi việc đã làm bao lâu.

## Được sửa

- `apps/api/src/modules/todos/**`
- `apps/web/src/features/todos/**`
- `apps/web/src/components/clock/**`
- `apps/web/src/app/App.tsx` (chỉ phần đồng hồ)
- `apps/web/src/styles/app.css` (chỉ thêm kiểu cho dòng việc)
- `apps/web/src/test/fakeApi.ts`, `todos.test.tsx`, `clock.test.tsx`
- `docs/API.md` mục 6

## Không được đụng vào

- `.local/`, các file `.env`, thư mục `E:\mam-chung` (web thật đang chạy từ đó)
- Không cài thêm thư viện

## Quy tắc đã chốt

**Máy chủ**

- Dùng hai trường có sẵn trong `models.ts`: `estimateMinutes` và `timeSpentSeconds`. Không thêm trường mới.
- `Todo` trả thêm `estimateMinutes: number | null` và `timeSpentSeconds: number`. Việc cũ thiếu trường thì trả `null` và `0`.
- `POST` và `PATCH` nhận thêm `estimateMinutes`: số nguyên 1 đến 1440, hoặc `null`.
- `POST /api/todos/:id/time`, body `{ seconds }` (số nguyên 1 đến 43200), trả `200 Todo`. Cộng thêm bằng `$inc`, không tăng `revision`, dùng được cả với việc đã xong. Việc không có hoặc đã xóa trả `404`.
- Việc lặp kế tiếp chép `estimateMinutes`, còn `timeSpentSeconds` bắt đầu từ 0.

**Đang chạy**

- Mỗi lúc chỉ một việc chạy. Bấm ▶ việc khác thì lưu giờ việc cũ xong mới chạy việc mới.
- Việc đang chạy lưu trong `localStorage`, khóa có `userId`: `{ todoId, title, estimateMinutes, before, startedAt }`, với `before` là số giây đã làm trước đó. Tải lại hay đóng trang thì giờ vẫn chạy tiếp, tính từ `startedAt`.
- Dừng: gửi số giây lên máy chủ, thành công mới xóa khỏi `localStorage`. Lưu lỗi thì vẫn chạy tiếp và hiện lỗi, không mất giờ. Gặp `404` thì bỏ và báo "Việc này đã bị xóa."
- Mỗi lần chạy tính tối đa 12 giờ, phòng khi quên tắt. Dưới 1 giây thì không gửi.
- Mở web ở hai tab: đọc lại `localStorage` ngay trước khi gửi; tab kia đã dừng rồi thì không gửi nữa. Nghe sự kiện `storage` để hai tab khớp nhau.
- Tick xong việc đang chạy: lưu giờ trước rồi mới gọi `complete`.

**Đồng hồ**

- Đồng hồ giờ vẫn hiện như cũ. Khi có việc đang chạy, bên trái có thêm khung: tên việc (dài quá thì cắt bằng "…"), `FlipDigits` và nút dừng nhãn `Dừng: <tên việc>`.
- Có dự kiến: hiện `dự kiến − đã làm`, tính cả các lần trước. Về 0 thì kêu `play("cheer")`, hiện thông báo "⏰ Hết giờ: <tên việc>" một lần, rồi đếm tiến phần quá giờ với chữ "Quá giờ". Tải lại trang khi đã quá giờ thì không báo lại.
- Không có dự kiến: đếm tiến tổng thời gian đã làm.
- Màn hình từ 760px trở xuống: khung việc nằm bên trái đồng hồ, tên việc cắt ngắn, trang không cuộn ngang ở 375px.

- Sửa kèm trong `clock.css`: ở vài vị trí cuộn, mép trên hàng đồng hồ lộ một vệt mờ 1–2px của nội dung bên dưới. Đặt `top: -1px` và cộng thêm 1px lề trên là hết (đã thử ở 1280px).
- Hàng đồng hồ cao lên hay thấp đi thì sửa `scroll-padding-top` theo.

**Dòng việc**

- Kéo thả, phím ↑ ↓ và tab "Hết hạn" của task-05 phải chạy như cũ.
- Nút ▶ hoặc ⏸ đứng trước ngôi sao, ở mọi danh sách việc chưa xong, kể cả trang Tổng quan. Nhãn `Bấm giờ: <tên>` hoặc `Dừng: <tên>`.
- Dòng nhỏ dưới tên ghi thêm "Đã làm 25 phút / 2 giờ", hoặc "Đã làm 25 phút" khi không có dự kiến. Chưa làm và không có dự kiến thì không ghi gì.
- Hộp "Sửa việc" có ô "Thời gian dự kiến (phút)", để trống được. Ô thêm việc ở trên cùng giữ nguyên.

## Các bước

Mỗi bước một commit: `task-07 bước 1/4: ...`. Viết test trước, thấy test hỏng rồi mới viết code.

1. Máy chủ: hai trường, `POST /todos/:id/time`, chép sang việc kế tiếp. Cập nhật `openapi.ts` và `docs/API.md`.
2. Web: phần nhớ việc đang chạy (`features/todos/timer.ts`), test bằng giờ giả: tải lại trang, đổi việc, lưu lỗi, 404, quá 12 giờ, hai tab.
3. Web: nút trên dòng việc, ô dự kiến, khung trên đồng hồ, báo hết giờ.
4. Thử thật bằng `npm run build` rồi `npm run qa:local`: đặt dự kiến 1 phút và chờ hết giờ, tải lại trang giữa chừng, thử ở 375px.

## Xong khi

- [ ] Bấm ▶ thì đồng hồ đếm, dừng rồi thì dòng việc ghi đúng thời gian đã làm
- [ ] Hết thời gian dự kiến có tiếng và thông báo
- [ ] Tải lại trang không mất giờ
- [ ] `npm test`, `npm run lint`, `npm run build`, `npm run format:check` đều đạt

## Người review soi kỹ

- Bấm dừng hai lần nhanh, hoặc mất mạng lúc dừng: có cộng trùng hay mất giờ không.
- Việc đang chạy qua nửa đêm và sang "Hết hạn".
- Xóa việc đang chạy.

## Sửa sau review

Gemini nêu 3 lỗi, Claude đã đối chiếu với code: đúng cả ba. Viết test hỏng trước rồi mới sửa. Một commit: `task-07 sửa sau review: ...`.

1. **Dừng rồi chạy lại ngay thì đồng hồ quên phần vừa lưu** (`timer.ts`). Đã tái hiện trên trình duyệt: việc đã làm 4 giây, chạy lại thì `before` là 0.
   - Nhớ `timeSpentSeconds` trong phản hồi của `POST /time` theo id việc. Khi bắt đầu chạy, `before` lấy số lớn hơn giữa số vừa nhớ và `next.timeSpentSeconds`. Số này chỉ tăng nên lấy số lớn hơn là đúng.
   - Test: `POST` trả `timeSpentSeconds: 120`, gọi `changeTimer` chạy lại với `todo` cũ (0) thì `before` phải là 120.
2. **Bấm nút khác trong lúc đang lưu giờ thì bị bỏ qua im lặng, hoặc lỗi 409** (`timer.ts`, `TodoList.tsx`, `FlipClock.tsx`).
   - Cho giao diện biết khi nào đang lưu giờ, ví dụ hook `useTimerSaving()`. Trong lúc đó `busy` của `TodoList` là đúng, nên ô tick, ▶, ngôi sao và tay nắm đều khóa. Nút dừng trên đồng hồ cũng khóa.
   - Tick việc đang chạy: ô hiện dấu chọn ngay khi bấm. Lưu giờ lỗi thì bỏ dấu chọn. Tiếng và pháo giấy vẫn chỉ có sau khi lưu giờ xong.
   - Lưu xong hay lỗi đều phải mở khóa lại.
   - Test: giữ `POST /time` chưa trả lời, kiểm tra các nút bị khóa; trả lời xong thì mở và tick được. Thêm một test cho lúc lưu lỗi.
3. **`openapi.ts`**: bỏ `timeSpentSeconds` khỏi `TodoSummary`, API không trả trường này ở đó.

Không sửa: mất mạng đúng lúc máy chủ vừa lưu xong thì lần dừng sau cộng trùng đoạn đó. Rất hiếm, và muốn chặn phải thêm trường mới trong dữ liệu.

## Ghi chú

Chỉ ghi: cách đã thử mà hỏng, lỗi còn lại, chỗ làm khác spec.
