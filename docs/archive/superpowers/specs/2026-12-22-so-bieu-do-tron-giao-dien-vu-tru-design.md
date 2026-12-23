# Sổ có biểu đồ tròn và chia trang; kết hợp giao diện "vũ trụ"

Ngày 22/12/2026. Người dùng đã duyệt Phần 1. Với Phần 2, người dùng dặn "đề xuất xong triển khai luôn", nên thiết kế được viết ra rồi làm ngay, không chờ duyệt.

## Ý định

- **Sổ:** nhìn nhanh tiền chi chia cho các danh mục, và danh sách giao dịch không dài mãi khi tháng có nhiều khoản.
- **Giao diện:** người dùng nhờ một AI khác làm bản giao diện tương tác dựa trên trang Tổng quan của web. Bản đó là một file HTML, dùng Tailwind CDN và dữ liệu giả. Người dùng thích bản đó và muốn gộp phần giao diện của nó vào web. Các hiệu ứng đã làm, mọi tính năng, dữ liệu và máy chủ giữ nguyên.

## Phần 1: Sổ

1. **Biểu đồ tròn.**
   - Thêm thẻ "Tỉ lệ chi" bên phải thẻ tổng. Hai thẻ nằm ngang, thẻ biểu đồ chiếm 1/4, thẻ tổng chiếm 3/4.
   - Vòng tròn chia tiền chi theo danh mục, giống "Tiền ra đi đâu" ở tab Biểu đồ.
     - Giữa vòng là tổng chi, viết gọn (vd "7,48 tr").
     - Rê chuột vào một lát thì hiện tên danh mục và phần trăm.
   - Không lặp lại danh sách danh mục. Thanh ngang của thẻ tổng đổi sang màu lát tương ứng và làm luôn chú thích:
     - 4 danh mục lớn nhất mỗi danh mục một màu;
     - từ danh mục thứ 5 dùng chung một màu.
   - Khi khung chứa hẹp, dưới khoảng 760 px, thẻ biểu đồ xuống dưới thẻ tổng.
   - Tháng chưa chi gì thì thẻ biểu đồ ghi: "Tháng này chưa có khoản chi."
2. **Chia trang.**
   - Mỗi trang 15 khoản của tháng đang chọn, mới nhất trước, vẫn nhóm theo ngày.
     - Máy chủ đã sắp sẵn: ngày giảm dần, rồi id giảm dần.
   - Dưới danh sách có thanh số trang: ‹ lùi, các số trang, › tới.
     - Nhiều trang thì rút gọn bằng "…". Luôn giữ trang đầu, trang cuối, trang hiện tại và hai trang hai bên.
     - Thanh chỉ hiện khi có hơn 1 trang.
     - Bỏ nút "Xem thêm".
   - Đổi tháng, tìm ghi chú hay lọc danh mục thì về trang 1.
   - Đổi trang thì cuộn lên đầu danh sách, các dòng mới chạy vào.
   - Sau khi xóa, nếu trang đang xem vượt quá số trang thì lùi về trang cuối.
   - Không đổi máy chủ: dùng `page` và `limit=15` sẵn có.

## Phần 2: Kết hợp giao diện

### Lấy từ bản kia

1. **Phông chữ.** Tiêu đề, con số, nút và menu dùng Baloo 2. Chữ thường dùng Nunito.
   - Bản kia dùng Fredoka, nhưng Fredoka không có bộ chữ tiếng Việt (ầ, ệ, ữ…), nên chữ có dấu sẽ bị lẫn phông khác.
2. **Màu.**
   - Nền: `#15112B`, thanh menu `#0E0B1E`.
   - Màu chính theo khu: hồng `#FF6B9D` (Tổng quan, Chi tiêu), mint `#3CE8B5` (Tập luyện), vàng `#FFD166` (Việc cần làm), xanh trời `#38BDF8` (Cài đặt).
   - Màu biểu đồ giữ nguyên bộ đã kiểm tra cho người mù màu.
3. **Thẻ kiểu kính mờ.**
   - Nền dốc màu từ `rgba(37,30,77,.88)` sang `rgba(26,21,56,.92)`.
   - Viền 1 px `rgba(167,139,250,.16)`, sáng lên khi rê chuột.
   - Có bóng đổ và một vệt sáng mảnh ở mép trên.
4. **Nút 3D** kiểu Duolingo, cho nút chính.
   - Nền dốc màu, có gờ đáy đặc màu đậm hơn.
   - Rê chuột thì nhấc lên 2 px, nhấn thì lún xuống và gờ thu lại.
   - Bo góc 16 px.
5. **Ô nhập, nút chọn tab và thanh cuộn.**
   - Ô nhập nền tối, viền tím, khi chọn thì viền và quầng theo màu khu.
   - Nút chọn tab là một dải tối có viền, tab đang chọn tô màu khu.
   - Thanh cuộn mảnh màu tím.
6. **Thanh menu.**
   - Logo là mầm hai lá mint và hồng, đặt trong ô dốc màu.
   - Dưới tên có dòng "Cùng lớn mỗi ngày ✨".
   - Mục đang chọn tô màu khu và có quầng sáng. Vẫn giữ hiệu ứng trượt.
   - Đáy thanh có thẻ "✨ Mẹo nhỏ" (chỉ trên màn hình rộng).
7. **Nền sao.**
   - 36 chấm sáng lấp lánh, cố định sau nội dung.
   - Lớp sao nhích nhẹ ngược hướng chuột, tối đa khoảng 9 px.
8. **Tổng quan.**
   - Ba vòng phát sáng, đầu nét bo tròn, có biểu tượng ở đỉnh mỗi vòng: ví, tạ, dấu tick.
   - Giữa vòng là Bé Mầm, thứ và ngày.
   - Mỗi thẻ số liệu có chấm màu nhấp nháy và ô biểu tượng bên phải.
   - Thẻ tập luyện hiện tên các bài của buổi gần nhất: 3 bài đầu, rồi nút "+N bài" hoặc "Thu gọn".
   - Đầu trang có chip ngày, nút loa và huy hiệu "🔥 N ngày chăm chỉ".
   - Dưới tiêu đề có câu động viên.
9. **Bé Mầm** (hình SVG lấy từ bản kia).
   - Luôn lơ lửng nhẹ, lá đung đưa, mắt chớp.
   - Chạm vào thì Bé Mầm nảy lên, kèm bong bóng nói một câu (6 câu của bản kia) trong 2,8 s, một chùm pháo giấy nhỏ và tiếng "pop".
10. **Pháo giấy.** Bắn khi:
    - tick xong một việc (ngay tại ô tick);
    - xong việc cuối cùng của danh sách: hai chùm lớn kèm nhạc chúc mừng, và Bé Mầm nói "Nở hoa rồi! Bạn giỏi quá đi! 🌸🎉";
    - chạm Bé Mầm;
    - chạm huy hiệu.
11. **Âm thanh** tạo bằng Web Audio, không cần file. Gồm:
    - "pop" khi tick, thêm việc hoặc chạm Bé Mầm;
    - tiếng trầm khi bỏ tick;
    - "click" khi chuyển trang hoặc tab;
    - tiếng chuông khi gắn sao;
    - nhạc chúc mừng khi xong hết việc.
12. **Việc cần làm.**
    - Ô tick bo góc viền vàng. Khi tick thì nảy lò xo, tô vàng và có quầng.
    - Một vạch vàng vẽ dần ngang qua tên việc.
    - Ngôi sao xoay khi bấm; khi gắn sao thì bắn một chùm pháo giấy vàng.
13. **Thông báo và hộp thoại.**
    - Thông báo là thẻ kính mờ ở góc dưới bên phải trên màn hình rộng.
    - Hộp thoại mở ra bằng hiệu ứng "bật" (phóng từ 0,88 và nhích lên 14 px).

### Giữ của web

- **Hiệu ứng đã làm:** chuyển trang, công tắc hiệu ứng, biểu đồ tròn chạy, số đếm lên, thanh menu trượt, vòng tròn vẽ dần, ngăn tuần.
- **Tính năng:** mọi trang, tính năng và dữ liệu. Không sửa máy chủ.
- **Menu trên điện thoại:** vẫn là thanh dưới đáy.

### Không lấy

- Nút và hộp thoại "Ghi chạy bộ": người dùng đã bỏ chạy bộ.
- Menu ba gạch trên điện thoại.
- Số giả của bản kia (ngân sách 5 triệu, mục tiêu 4 buổi). Vòng tròn giữ cách tính hiện tại.
- Các trang "xem trước" rút gọn của bản kia.
- Tailwind. Mọi thứ viết bằng CSS sẵn có.

### Quy tắc

- **Khi công tắc "Hiệu ứng chuyển động" tắt:**
  - sao không lấp lánh và không nhích theo chuột;
  - Bé Mầm đứng yên;
  - không bắn pháo giấy;
  - nội dung vẫn đầy đủ.
- **Âm thanh:**
  - Công tắc riêng "Âm thanh vui nhộn" trong Cài đặt, bật sẵn.
  - Lưu ở khóa `localStorage` `mam-chung-sound`: `"off"` là tắt, không có khóa là bật.
  - Nút loa ở Tổng quan đổi cùng công tắc đó.
  - Trình duyệt không có Web Audio thì im lặng.
- **Bé Mầm theo số thật:**
  - cười khi hôm nay đã xong ít nhất 1 việc;
  - nở hoa khi xong hết việc (còn 0 và đã xong ít nhất 1);
  - cầm tạ khi buổi tập gần nhất là hôm nay.
- **Huy hiệu chuỗi:**
  - Đếm số ngày liền nhau có xong ít nhất 1 việc, tính lùi từ hôm nay.
  - Nếu hôm nay chưa xong việc nào thì bắt đầu đếm từ hôm qua.
  - Chỉ xét 90 ngày gần nhất, lấy từ `/todos/stats?days=90`.
  - Chuỗi bằng 0 thì ẩn huy hiệu.
- **Câu động viên** dựa trên số việc còn lại hôm nay L (gồm cả việc quá hạn) và số việc đã xong hôm nay D:
  - L = 0, D = 0: "Hôm nay chưa có việc nào. Thêm một việc nhé! 🌱"
  - L = 0, D > 0: "Xuất sắc! Xong hết việc hôm nay rồi, nghỉ ngơi thôi! 🎉"
  - D = 0: "Hôm nay có L việc, cùng làm nhé! 💪". Nếu hôm nay đã tập: "Hôm nay tập xong rồi, xử nốt L việc nhé! 💪"
  - L ≤ 2: "Sắp về đích rồi! Chỉ còn đúng L việc nữa thôi 🔥"
  - Còn lại: "Quá mượt! Đã xong D việc, còn L việc nữa nhé ✨"
- **"Việc cuối cùng"** là việc cuối cùng chưa xong trong danh sách đang hiện.

## Các cách đã cân nhắc

1. **Viết lại giao diện bằng Tailwind như bản kia.** Phải thêm thư viện và viết lại mọi thành phần, dễ mất các hiệu ứng đã làm.
2. **Nhúng nguyên file HTML.** Dữ liệu giả, không nối với máy chủ.
3. **(Chọn)** Giữ React và CSS hiện có. Đổi màu, phông, khung trong `app.css`, thêm vài thành phần nhỏ (nền sao, Bé Mầm, pháo giấy, âm thanh) chạy bằng dữ liệu thật.

## Để lại cho người làm

- Kích thước, bóng đổ, vị trí bong bóng: theo bản kia, chỉnh cho vừa bố cục.
- Câu chữ ngắn trên thẻ "Mẹo nhỏ": theo bản kia.
