# task-06: Đồng hồ lật góc phải

Người làm: Gemini. Review: Codex. Nhánh: `task-06-dong-ho-lat`. Thư mục làm: `E:\mam-chung-gemini`.

## Cần làm

Góc trên bên phải mọi trang có đồng hồ giờ, phút, giây. Số đổi thì thẻ số lật xuống như lật sách. Task-07 sẽ dùng lại các thẻ số này để đếm giờ làm việc.

## Được sửa

- `apps/web/src/components/clock/FlipDigits.tsx`, `FlipClock.tsx`, `clock.css` (tạo mới)
- `apps/web/src/app/App.tsx` (chỉ thêm đồng hồ vào `Layout`)
- `apps/web/src/test/clock.test.tsx` (tạo mới)

## Không được đụng vào

- `.local/`, các file `.env`, thư mục `E:\mam-chung` (web thật đang chạy từ đó)
- `apps/api/`, `apps/web/src/features/`, `apps/web/src/lib/`, `apps/web/src/styles/app.css` (task-05 đang sửa)
- Đừng chạy `npm run dev`. Chỉ một AI chạy `npm run qa:local` mỗi lúc, vì dùng chung cổng; cổng 5174 đang bận thì chờ AI kia xong
- Không cài thêm thư viện, không tải phông chữ mới

## Quy tắc đã chốt

**Hai thành phần**

- `FlipDigits({ value }: { value: string })`: mỗi chữ số là một thẻ, dấu `:` đứng giữa không có thẻ. Chỉ thẻ có số vừa đổi mới lật. Toàn bộ phần này `aria-hidden="true"`. Nhận được chuỗi dài ngắn khác nhau, ví dụ `09:41:07` và `1:59:03`.
- `FlipClock()`: đọc giờ rồi đưa cho `FlipDigits`. Bọc ngoài là `role="img"` với `aria-label="Bây giờ là 09:41"`, chỉ đổi theo phút, không đặt `aria-live`.

**Giờ**

- Theo múi giờ của người dùng: `useAuthStore((s) => s.user!.timezone)`, kiểu 24 giờ. Nửa đêm là `00`, không phải `24`.
- Mỗi lần cập nhật đều đọc lại `new Date()`, không tự cộng thêm 1 giây. Hẹn giờ tới đúng đầu giây kế tiếp. Tab bị ẩn rồi mở lại phải đúng giờ ngay. Gỡ đồng hồ thì hủy hẹn giờ.
- Chỉ đồng hồ vẽ lại mỗi giây, không kéo cả `Layout` vẽ lại.

**Lật**

- Mỗi thẻ có nửa trên và nửa dưới, có khe ngang ở giữa. Khi đổi số, nửa trên của số cũ gập xuống quanh khe (`rotateX`, có `perspective`), rồi nửa dưới của số mới mở ra. Khoảng 0,5 giây, chỉ dùng CSS.
- Mới mở trang thì hiện số luôn, không lật cả loạt.
- Tắt "Hiệu ứng chuyển động" (`data-motion="off"`) thì số đổi thẳng, không kẹt thẻ ở giữa chừng. `app.css` đã tắt mọi `animation` lúc đó, nên trạng thái cuối phải đúng cả khi không có animation. Không dựa vào `animationend` để hiện số mới.

**Chỗ đứng và kiểu dáng**

- Trong `Layout`, đặt ngay trước `<main>` và nằm ngoài `<main>`, vì mọi thứ trong `<main>` bị cho chạy hiệu ứng chuyển trang.
- Là một hàng riêng căn phải, `position: sticky; top: 0`, chừa lề trái 232px cho thanh menu. Hàng này chiếm chỗ thật nên không che tiêu đề hay nút ở góc phải trang. Cuộn trang thì đồng hồ vẫn ở trên. Hàng có nền đặc cùng màu nền trang (`--night`), để nội dung cuộn xuống dưới hàng này chứ không nằm lẫn với số.
- `z-index: 9`: dưới thanh menu (10), hộp thoại (40) và thông báo (50).
- Theo màu Đêm tím có sẵn: nền thẻ `--raised`, viền `--line`, chữ `--ink`, phông `--display`, chữ số rộng bằng nhau. Dấu `:` dùng `--accent` để đổi màu theo trang. Thẻ cao khoảng 40px.
- Màn hình từ 760px trở xuống: lề trái 0, thẻ nhỏ hơn (khoảng 28px), ẩn phần giây. Trang không cuộn ngang ở 375px.
- Trang đăng nhập không có đồng hồ.

## Các bước

Mỗi bước một commit: `task-06 bước 1/3: ...`. Viết test trước, thấy test hỏng rồi mới viết code.

1. `FlipDigits`: chỉ thẻ đổi số mới lật, lần đầu không lật, chuỗi đổi độ dài vẫn đúng.
2. `FlipClock`: test với giờ giả (`vi.useFakeTimers`): đúng múi giờ, nửa đêm là `00:00:00`, qua một giây đổi đúng, gỡ ra không còn hẹn giờ.
3. Gắn vào `Layout`, chỉnh kiểu dáng. Thử thật bằng `npm run build` rồi `npm run qa:local` ở 1280px và 375px, cả khi tắt hiệu ứng trong Cài đặt.

## Xong khi

- [ ] Trang nào cũng thấy đồng hồ ở góc trên bên phải, số lật khi đổi
- [ ] Không che tiêu đề hay nút nào ở Tổng quan, Chi tiêu, Tập luyện, Việc cần làm, Cài đặt, cả trên điện thoại
- [ ] `npm test`, `npm run lint`, `npm run build`, `npm run format:check` đều đạt

## Người review soi kỹ

- Để tab ẩn vài phút rồi mở lại: có đúng giờ ngay không.
- Tắt hiệu ứng: có số nào hiện nửa cũ nửa mới không.
- Các test cũ có dùng giờ giả có bị đồng hồ làm treo không.

## Sửa sau review

Một commit: `task-06 sửa sau review: ...`. Lỗi do spec cũ, không phải do code.

1. `clock.css`: ở Chi tiêu, cuộn khoảng 95px thì đồng hồ đè lên nút "Ghi khoản mới".
   - Cho `.flip-clock` nền đặc `--night` và lề dưới khoảng 10px. Lúc chưa cuộn, hàng này phải liền với nền trang, không thấy viền hay mảng khác màu.
   - Bỏ `pointer-events: none`, để không bấm nhầm vào nút đang nằm khuất dưới hàng.
   - Thêm `scroll-padding-top` cho trang bằng chiều cao hàng, để khi dùng phím Tab, ô đang chọn không bị khuất.
2. Thử lại bằng `npm run build` rồi `npm run qa:local` ở 1280px và 375px, lúc chưa cuộn và lúc đã cuộn, ở Chi tiêu và Cài đặt.

Không sửa: số lật lại một lần khi tắt rồi bật hiệu ứng trước lần đổi số kế tiếp. Rất nhẹ, tự đúng sau nửa giây.

## Ghi chú

Chỉ ghi: cách đã thử mà hỏng, lỗi còn lại, chỗ làm khác spec.
