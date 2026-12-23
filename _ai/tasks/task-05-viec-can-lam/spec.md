# task-05: Việc hết hạn, kéo thả, Biểu đồ lên đầu

Người làm: Codex. Review: Gemini. Nhánh: `task-05-viec-can-lam`. Thư mục làm: `E:\mam-chung-codex`.

## Cần làm

- Tab "Hôm nay" chỉ có việc của hôm nay. Việc của ngày cũ chưa làm tự sang tab mới "Hết hạn".
- Kéo thả để xếp thứ tự việc trong tab "Hôm nay", tải lại trang vẫn giữ thứ tự.
- Tab "Biểu đồ" đứng đầu hàng tab. Mở trang vẫn vào "Hôm nay".

## Được sửa

- `apps/api/src/modules/todos/**`
- `apps/web/src/features/todos/**`
- `apps/web/src/features/home/HomePage.tsx` (chỉ phần việc cần làm)
- `apps/web/src/lib/motion.ts` (chỉ `useEntrance`, xem bước 3)
- `apps/web/src/styles/app.css` (chỉ thêm kiểu cho dòng việc)
- `apps/web/src/test/fakeApi.ts`, `features.test.tsx`, `app.test.tsx`; test mới viết ở `apps/web/src/test/todos.test.tsx`
- `docs/API.md` mục 6

## Không được đụng vào

- `.local/`, các file `.env`, thư mục `E:\mam-chung` (web thật đang chạy từ đó)
- `apps/web/src/app/App.tsx`, `apps/web/src/components/clock/` (task-06 đang sửa)
- Đừng chạy `npm run dev`. Chỉ một AI chạy `npm run qa:local` mỗi lúc, vì dùng chung cổng; cổng 5174 đang bận thì chờ AI kia xong
- Không cài thư viện kéo thả

## Quy tắc đã chốt

**Hết hạn**

- `overdue` giữ nghĩa cũ: chưa xong và `deadline < hôm nay`.
- `view=today`: `deadline` đúng bằng hôm nay. `view=expired` (mới): `deadline < hôm nay`, hạn mới nhất trước. `view=open` (tab "Tất cả"): mọi việc chưa xong, trừ việc hết hạn. `view=done`: như cũ.
- `summary.items`: chỉ việc của hôm nay, tối đa 5. `summary.today`, `summary.overdue` và `stats`: cách đếm như cũ.
- Việc hết hạn vẫn tick xong, sửa ngày, xóa được. Không tự xóa việc nào.

**Việc lặp lại bị bỏ lỡ**

- Khi một việc lặp đã quá hạn mà chưa có việc kế tiếp, máy chủ tạo **một** việc kế tiếp bằng `nextDeadline(...)` sẵn có. Việc cũ nằm lại ở Hết hạn. Bỏ nhiều ngày cũng chỉ tạo một, không tạo bù từng ngày. Ví dụ: "Tập gym" lặp hằng ngày, hạn 21/12, hôm nay 23/12: 21/12 nằm ở Hết hạn, có thêm một "Tập gym" hạn 23/12.
- Chạy trước `list`, `summary` và `stats`. Bước dò chỉ đọc, không khóa. Có việc thiếu thì mới mở giao dịch riêng, gọi `users.lock` đầu tiên, dò lại rồi tạo. Trang Tổng quan gọi ba API cùng lúc nên phải chịu được chạy song song.
- Nối với việc cũ bằng `sourceTaskId` như `complete` đang làm. `hasSpawnedFrom` tính cả việc đã xóa: xóa việc hôm nay thì không được tạo lại nó. Sau đó tick xong việc cũ ở Hết hạn cũng không tạo thêm.
- Việc kế tiếp, tạo ở đây hay ở `complete`, chép cả `sortOrder` của việc cũ, để thứ tự hôm nay còn nguyên vào ngày mai.

**Thứ tự**

- Thêm trường `sortOrder: Number, default: null` trong `models.ts`. Không dùng trường `position` cũ (kiểu chữ, của bản trước).
- Xếp `today`, `open` và `summary` theo: có hạn trước → hạn sớm trước → có `sortOrder` trước → `sortOrder` nhỏ trước → quan trọng trước → mới tạo trước. Chưa kéo lần nào thì thứ tự như bây giờ. Đã kéo rồi thì việc mới thêm nằm cuối.
- `PUT /api/todos/order`, body `{ ids: string[] }` (1 đến 200, không trùng), trả `204`. Máy chủ lấy mọi việc chưa xong của hôm nay theo thứ tự hiện tại, đưa các `ids` lên trước theo thứ tự gửi, phần còn lại theo sau, rồi ghi `sortOrder` 0, 1, 2... Bỏ qua id không thuộc danh sách đó hoặc của người khác. Không tăng `revision`.

**Kéo thả trên web**

- Chỉ ở tab "Hôm nay". `TodoList` nhận thêm prop `sortable?: boolean`; trang Tổng quan và các tab khác không có tay nắm.
- Tay nắm (biểu tượng `GripVertical` của `lucide-react`) đứng đầu dòng. Dùng pointer events, `setPointerCapture` và `touch-action: none` trên tay nắm, để chuột và ngón tay đều kéo được, còn vuốt chỗ khác vẫn cuộn trang.
- Trong lúc kéo: dòng đang kéo nổi lên và đi theo tay, các dòng khác dạt ra bằng `transform`. Chỉ đổi thứ tự thật khi thả.
- Bàn phím: tay nắm là nút, nhãn `Đổi thứ tự: <tên việc>`; phím ↑ ↓ đổi chỗ một bậc và giữ focus.
- Thả xong hiện thứ tự mới ngay, không chờ máy chủ. Lưu lỗi thì trả lại thứ tự cũ và hiện lỗi.
- Tắt "Hiệu ứng chuyển động" thì vẫn kéo được, chỉ không trượt mượt.

**Chữ trên web**

- Thứ tự tab: Biểu đồ, Hôm nay, Tất cả, Hết hạn, Đã xong. Tab Hết hạn trống ghi "Không có việc nào hết hạn."
- Đổi chữ "Quá hạn" thành "Hết hạn" ở `TodoList`, `TodoStats` và `HomePage`.
- Trang Tổng quan: "Việc còn lại hôm nay", câu động viên và Bé Mầm nở hoa chỉ tính `summary.today`, không cộng việc hết hạn. Dòng nhỏ vẫn ghi "còn N việc hết hạn" nếu có.
- Hàng tab phải vừa màn hình rộng 375px (cuộn ngang trong hàng tab được, cả trang thì không).

## Các bước

Mỗi bước một commit: `task-05 bước 1/4: ...`. Viết test trước, thấy test hỏng rồi mới viết code.

1. Máy chủ: `view=expired`, `today`, `open`, `summary` mới và tự tạo việc kế tiếp. Test: ví dụ "Tập gym" ở trên; lặp hằng tuần và hằng tháng; gọi 3 API song song chỉ tạo một việc; xóa việc hôm nay rồi mở lại không sinh lại; tick xong việc cũ trả `next: null`.
2. Máy chủ: `sortOrder` và `PUT /todos/order`. Test: giữ thứ tự khi đọc lại; việc mới nằm cuối; id lạ và id của người khác bị bỏ qua; `revision` không đổi; ngày hôm sau vẫn giữ thứ tự. Cập nhật `openapi.ts` và `docs/API.md`.
3. Web: các tab, chữ "Hết hạn", trang Tổng quan, kéo thả. Test: thứ tự tab, mở trang vào "Hôm nay", phím ↑ ↓ gọi đúng `PUT /todos/order`, lưu lỗi trả lại thứ tự cũ. **Bẫy:** `useEntrance` coi dòng bị dời chỗ là dòng mới và cho chạy hiệu ứng lại. Sửa để bỏ qua phần tử vừa bị gỡ vừa được thêm trong cùng một lượt, kèm test.
4. Thử thật bằng `npm run build` rồi `npm run qa:local`: kéo bằng chuột, kéo ở cỡ màn hình 375px, tải lại trang.

## Xong khi

- [ ] Việc hôm qua chưa làm nằm ở "Hết hạn"; việc lặp có bản mới ở "Hôm nay"
- [ ] Kéo thả được bằng chuột, ngón tay, bàn phím; tải lại trang vẫn đúng thứ tự
- [ ] "Biểu đồ" đứng đầu hàng tab
- [ ] `npm test`, `npm run lint`, `npm run build`, `npm run format:check` đều đạt

## Người review soi kỹ

- Mở web qua nửa đêm, hoặc ba API gọi cùng lúc: có sinh trùng việc không.
- Kéo khi vừa có việc được tick xong ở nơi khác.
- Việc có hạn hôm nay nhiều hơn 20 (danh sách chia trang).
- Việc lặp hằng tháng neo ngày 31.

## Sửa sau review

Một commit: `task-05 sửa sau review: ...`. Viết test trước, thấy test hỏng rồi mới sửa. Claude đã làm lại được cả hai lỗi đầu trên trình duyệt thật.

1. `TodoList.tsx`: cuộn trang trong lúc đang kéo thì dòng lệch khỏi con trỏ và thả sai chỗ (con trỏ ở V11, việc vẫn nằm ở vị trí đầu). Tính vị trí có cộng độ cuộn của trang, kể cả khi chỉ cuộn mà không di chuột.
2. `TodoList.tsx`: đang chờ lưu thứ tự mà bấm "Xem thêm" thì việc của trang 2 nhảy lên đầu danh sách, vì `indexOf` trả `-1`. Việc không có trong danh sách gửi đi phải nằm sau, giữ thứ tự cũ.
3. `openapi.ts` của todos: mã 204 của `PUT /todos/order` đang ghi "Đã xóa". Đổi thành "Đã lưu thứ tự"; `DELETE` giữ nguyên.

Không sửa: mất focus khi bấm ↑ ↓. Đã thử trên Chromium thật, cả lúc lưu lỗi, focus vẫn giữ đúng.

## Ghi chú

Chỉ ghi: cách đã thử mà hỏng, lỗi còn lại, chỗ làm khác spec.
