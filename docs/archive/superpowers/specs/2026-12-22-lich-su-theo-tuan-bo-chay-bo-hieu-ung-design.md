# Lịch sử theo tuần, bỏ chạy bộ, hiệu ứng chuyển trang

Thiết kế ngắn, người dùng đã duyệt ngày 22/12/2026.

## Ý định

Người dùng (một người) đang theo lịch tập 5 tuần. Họ muốn:

- Xem Lịch sử theo từng tuần cho gọn.
- Bỏ phần chạy bộ, vì gần như không có thời gian chạy.
- Web sống động hơn: khi chuyển trang, nút và chữ chạy chậm từ trái sang, lần lượt từng cái.

Windows trên máy họ đang tắt hiệu ứng hoạt ảnh. Web hiện làm theo `prefers-reduced-motion` nên đứng yên hoàn toàn, kể cả các hiệu ứng làm trước đó.

## Mục tiêu

1. **Lịch sử theo tuần.**
   - Mỗi tuần (thứ 2 đến chủ nhật) là một ngăn.
   - Tiêu đề ngăn: "Tuần này · dd/mm – dd/mm", "Tuần trước · dd/mm – dd/mm", hoặc "dd/mm – dd/mm" cho các tuần cũ hơn.
   - Tóm tắt: "N buổi · N hiệp · N kg". Khối lượng tính bằng kg × số lần, giống phần Tiến bộ.
   - Ngăn mới nhất mở sẵn, các ngăn cũ gập lại, bấm để mở.
   - Từng dòng giữ nguyên như cũ, sửa và xóa buổi vẫn như trước.
2. **Bỏ chạy bộ khỏi web.**
   - Bỏ nút "Ghi chạy bộ" ở Tập luyện và Tổng quan.
   - Bỏ nút "Ghi chạy sáng" trong Lịch tập.
   - Bỏ buổi chạy trong Lịch sử và thẻ "Chạy bộ" trong Tiến bộ.
   - Dòng dặn chạy sáng của lịch tập (lấy từ file Word) giữ nguyên.
3. **Hiệu ứng.**
   - **Công tắc:** thêm công tắc "Hiệu ứng chuyển động" trong Cài đặt, bật sẵn. Mọi hiệu ứng của web theo công tắc này thay vì theo Windows.
   - **Khi chuyển trang hoặc tab:**
     - Nội dung cũ mờ đi nhanh.
     - Tiêu đề, nút, thẻ, dòng của trang mới lần lượt trượt từ trái sang và rõ dần.
     - Cả trang chạy xong trong khoảng 1 giây.
     - Danh sách dài thì chỉ khoảng 10 mục đầu chạy lần lượt.
     - Thanh menu đứng yên.

## Không làm

- Không đổi máy chủ hay dữ liệu chạy bộ, để sau này bật lại được.
- Không đổi nội dung lịch tập.
- Không đổi cài đặt Windows của người dùng.

## Ràng buộc

- Một người dùng, giao diện tiếng Việt, số viết theo kiểu vi-VN.
- Chỉ sửa `apps/web`.
- Không đưa số liệu riêng của người dùng vào tài liệu, vì kho mã là công khai.

## Các cách đã cân nhắc

- **Bật hiệu ứng khi Windows đang tắt:**
  - Chọn: làm công tắc riêng trong web, bật sẵn.
  - Không chọn: nhờ người dùng bật hiệu ứng trong Windows, vì cách này đổi cả máy.
  - Không chọn: bỏ qua cài đặt máy mà không có công tắc, vì người dùng sẽ không có cách tắt.
- **Làm mờ trang cũ:**
  - Chọn: đánh dấu `main` để nội dung cũ mờ đi, 0,15 giây sau mới đổi trang. Cách này chạy trên mọi trình duyệt và ít code.
  - Không chọn: View Transitions API, vì phải chặn từng kiểu chuyển trang và chỉ một số trình duyệt có.
- **Cho các mục chạy vào lần lượt:**
  - Chọn: một hook theo dõi phần nội dung chính và cho từng mục chạy vào theo thứ tự trên trang. Chỉ một chỗ để chỉnh tốc độ, và bắt được cả nội dung tải sau.
  - Không chọn: CSS `nth-child` cho từng loại khối, vì không giữ được thứ tự của cả trang.
- **Chia tuần trong Lịch sử:**
  - Chọn: web tự nhóm theo tuần từ danh sách đã tải, mỗi lần tải 100 buổi.
  - Không chọn: thêm API mới, vì không cần.

## Phần để người làm quyết

- Màu và khoảng cách của ngăn tuần, theo phong cách "Đêm tím" đang dùng.
- Các con số thời gian cụ thể, miễn sao cả trang chạy xong trong khoảng 1 giây.
