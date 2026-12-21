# Thiết kế: Rút gọn Mầm Chung

Ngày 2026-12-21. Trạng thái: **bản 2, chờ duyệt**. Chưa sửa code.

Thay đổi ở bản 2 theo yêu cầu của chủ dự án: giữ mục tiêu tiết kiệm và báo cáo; dựng lại lớp nghiệp vụ backend theo OOP/SOLID; hai AI khác viết backend, Claude làm frontend, review và sửa lỗi. Phần giao việc nằm ở [kế hoạch thực hiện](../plans/2026-12-21-rut-gon-mam-chung.md).

Ký hiệu: **[Bạn]** là điều chủ dự án đã nói; **[Đề xuất]** là lựa chọn của người thiết kế, có thể đổi.

## 1. Mục đích

- [Bạn] Web hiện có quá nhiều chức năng và quá cầu kỳ. Chỉ giữ ba phần: sổ chi tiêu, tập luyện có theo dõi tiến độ, và việc cần làm. Bỏ những thứ màu mè, rườm rà.
- [Bạn] Một người dùng. Một sổ chi tiêu, không chia ví. Tập tạ và chạy bộ. Có việc lặp lại, không cần nhắc giờ.
- [Bạn] Giữ mục tiêu tiết kiệm và báo cáo chi tiết. Backend dùng OOP và SOLID.
- [Đề xuất] Thước đo thành công: mở web lên là ghi được ngay; ghi một khoản chi chỉ cần số tiền và danh mục.

## 2. Phạm vi

### Điều hướng

Bốn mục: Tổng quan `/`, Chi tiêu `/finance`, Tập luyện `/fitness`, Việc cần làm `/tasks`. Cài đặt nằm riêng ở cuối. Các đường dẫn cũ `/couple`, `/shared`, `/invite/:code`, `/admin`, `/preview` hiển thị trang không tìm thấy.

### Tổng quan

Ba khối: đã chi/đã thu trong tháng; việc hôm nay và quá hạn; buổi tập gần nhất cùng số buổi tuần này. Mỗi khối có một nút thêm nhanh.

### Sổ chi tiêu

- Ba tab: **Sổ** (mặc định), **Tiết kiệm**, **Báo cáo**.
- Tab Sổ: tổng thu, tổng chi, chênh lệch của tháng đang chọn; chi theo danh mục; danh sách giao dịch.
- Form thêm: Thu/Chi, số tiền, danh mục, ghi chú (tùy chọn), ngày (mặc định hôm nay). Ghi chú trống thì dùng tên danh mục làm mô tả.
- Sửa, xóa, tìm theo ghi chú, lọc theo tháng và danh mục.
- Thêm, sửa, xóa danh mục riêng qua một cửa sổ nhỏ.
- Bỏ khỏi giao diện: ví, chuyển ví, đối soát, nhãn, nhân bản, ngân sách, giao dịch định kỳ, CSV.
- Tab Tiết kiệm: tạo/sửa/xóa mục tiêu (tên, số tiền cần, hạn, ghi chú), góp tiền, lịch sử góp, hoàn tác. Tiền góp là theo dõi riêng, không tự tạo khoản chi.
- Tab Báo cáo: 6 hoặc 12 tháng; thu/chi/chênh lệch từng tháng, so với tháng trước, xu hướng chi theo danh mục và bảng số liệu, như hiện nay.

Quy tắc:

- Khoản mới tự gắn vào một ví mặc định do máy chủ tạo khi cần; người dùng không thấy khái niệm ví.
- Ví mặc định **cho phép số dư âm**. Nếu không, quy tắc hiện tại sẽ từ chối khoản chi khi chưa ghi thu nhập.
- Giao dịch cũ ở mọi ví vẫn hiện trong sổ. Dòng chuyển ví và số dư ban đầu không tính vào thu/chi và không hiện trong danh sách.
- Khi sửa giao dịch cũ, giữ nguyên ví cũ của nó. Nếu ví cũ không cho âm và không đủ tiền, máy chủ bật cho phép âm thay vì báo lỗi.
- Không hiển thị "số dư", vì sổ chỉ theo dõi thu và chi.

### Tập luyện

Hai loại buổi tập:

- **Tập tạ:** một màn hình gồm ngày, các bài tập, mỗi bài nhiều hiệp với số kg và số lần. Chọn bài thì hiện kết quả lần gần nhất và điền sẵn. Lưu cả buổi một lần: thành công toàn bộ hoặc không lưu gì. Thời lượng và ghi chú là tùy chọn.
- **Chạy bộ:** ngày, quãng đường (km), thời gian; web tự tính tốc độ phút/km. Ghi chú tùy chọn.

Tiến độ:

- Tập tạ: chọn một bài, xem biểu đồ mức tạ cao nhất theo buổi và kỷ lục.
- Chạy bộ: biểu đồ quãng đường theo buổi, tốc độ, buổi dài nhất.
- Cân nặng: ghi theo ngày và một biểu đồ.
- Số buổi trong tuần gồm cả tập tạ và chạy bộ.

Lịch sử gộp hai loại, mới nhất trước, sửa và xóa được. Thêm được bài tập riêng.

Bỏ khỏi giao diện: mẫu buổi tập, RPE, loại hiệp, cảm giác, giờ bắt đầu/kết thúc, phân bố rep, bảng so sánh tuần, mục tiêu tuần, số đo khác ngoài cân nặng.

### Việc cần làm

- Ô thêm nhanh ở đầu trang: gõ tên, Enter là xong. Hạn chót tùy chọn.
- Ba bộ lọc: Hôm nay (gồm quá hạn), Tất cả (chưa xong), Đã xong.
- Mỗi việc: tick xong, tên, hạn chót, dấu quan trọng, biểu tượng lặp lại. Bấm vào để sửa hoặc xóa.
- Lặp lại hằng ngày/tuần/tháng. Việc lặp cần hạn chót; tick xong thì tạo lần kế tiếp. Nếu việc đã quá hạn nhiều kỳ, lần kế tiếp là kỳ gần nhất từ hôm nay trở đi, không tạo dồn các kỳ đã lỡ.
- Dấu quan trọng dùng mức ưu tiên có sẵn: bật là `HIGH`, tắt là `MEDIUM`; việc cũ `HIGH`/`URGENT` hiện là quan trọng.
- Việc cá nhân trong mọi danh sách cũ, kể cả danh sách đã lưu trữ, gộp chung một nơi.
- Việc cũ trạng thái "đang làm" hiện như chưa xong; việc đã hủy và việc chung cũ không hiện.
- Bỏ: mô tả dài, việc con, Kanban, lịch, Focus, thống kê, mua sắm, bình luận, danh sách, mẫu, giao việc, nhắc giờ, kéo thả, chọn hàng loạt, phím tắt, cú pháp nhập nhanh.

### Tài khoản và cài đặt

- Giữ đăng ký, đăng nhập, đổi tên, múi giờ, đổi mật khẩu, xóa tài khoản, cài lên điện thoại.
- Bỏ trang quản trị. Giữ lệnh đặt lại mật khẩu trên máy chủ (`admin:reset-password`), bỏ các lệnh cấp/thu quyền quản trị.
- Đóng/mở đăng ký chuyển từ trang quản trị sang biến môi trường `REGISTRATION_OPEN`, mặc định mở khi phát triển và **đóng ở production**. Hướng dẫn triển khai ghi rõ: mở để tạo tài khoản đầu tiên rồi đóng lại.
- Xóa tài khoản không còn bị chặn vì đang thuộc một cặp đôi.

### Giao diện

- Giữ tông xanh lá, nền sáng và phông chữ hiện tại; đỏ chỉ dùng cho lỗi/xóa.
- Bỏ khẩu hiệu, khối trang trí ở menu, hình minh họa, emoji, màu hồng, hiệu ứng chuyển động trang trí và các đoạn giải thích dài.
- Dùng tốt trên điện thoại; giữ nhãn cho trình đọc màn hình và điều khiển bằng bàn phím.

## 3. Ngoài phạm vi

- Không chuyển hoặc xóa dữ liệu cũ trong cơ sở dữ liệu.
- Không triển khai lên mạng trong đợt này; cấu hình Render được giữ và chỉnh cho khớp.
- Không thêm công nghệ mới.
- Ngân sách tháng là gợi ý chưa được chọn, có thể làm sau.

**Điều cần tránh:** ẩn chức năng nhưng để lại code thừa; làm mất dữ liệu; thêm ô bắt buộc mới vào form.

## 4. Các cách làm đã cân nhắc

| Cách                                       | Được                                                                                                                                                      | Mất                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **A. Giữ nền, thay từng module [Đề xuất]** | Giữ đăng nhập, dữ liệu và các hàm tính tiền/ngày đã kiểm thử; module mới sạch theo SOLID, dựng cạnh module cũ rồi mới gỡ cũ nên hai AI làm song song được | Tạm thời có hai bản cùng tồn tại đến hết giai đoạn 1 |
| B. Chỉ ẩn khỏi menu                        | Nhanh nhất                                                                                                                                                | Code vẫn nặng, form vẫn rườm rà                      |
| C. Viết lại từ đầu                         | Sạch nhất                                                                                                                                                 | Làm lại cả đăng nhập và bảo mật đang chạy tốt        |

## 5. Kiến trúc và ràng buộc kỹ thuật

```
React (features/ledger, savings, reports, training, todos)
        │  HTTP + JSON, theo hợp đồng trong kế hoạch
Express: route → controller → service (class) → repository (interface)
        │                                            │
   core: Clock, TransactionRunner, UserAccess   Mongoose repository
        │                                            │
        └────────────────── MongoDB ─────────────────┘
```

- Giữ React/Vite và Express/MongoDB, không thêm thư viện backend.
- Năm module nghiệp vụ: `ledger`, `savings`, `reports`, `training`, `todos`. Module không import service, model hay repository của nhau. Ngoại lệ duy nhất: `reports` đọc sổ qua interface `LedgerReader` do `ledger` cung cấp.
- SOLID áp dụng cụ thể: mỗi service một nhóm nghiệp vụ (S); quy tắc lặp là bảng chiến lược thêm được loại mới (O); bản giả trong test thay được repository thật (L); interface nhỏ theo đúng thứ service cần (I); service nhận phụ thuộc qua constructor, chỉ `index.ts` của module được nối bản thật (D).
- Không tạo lớp cha chung, container DI hay interface không ai dùng.
- Module mới đọc/ghi đúng collection cũ nên dữ liệu cũ vẫn còn. Chạy bộ dùng collection mới `runs`.
- Gỡ `couples`, `shared`, `planning`, `notifications`, `admin`, `dashboard` và bản cũ của `finance`, `fitness`, `tasks`, cùng hai tác vụ nền. Nhờ vậy gói Render miễn phí có ngủ cũng không làm trễ việc gì.
- Quyền sở hữu kiểm tra ở máy chủ: mỗi tài khoản chỉ đọc/ghi dữ liệu của mình.
- Nhánh cũ `codex/deploy-render-free` giữ nguyên.

## 6. Kiểm tra hoàn thành

- **Chi tiêu:** ghi được khoản chi đầu tiên khi chưa có thu nhập; tổng tháng khớp; dữ liệu cũ vẫn hiện; tiết kiệm và báo cáo cho cùng số liệu như bản cũ.
- **Tập luyện:** lưu buổi tạ nhiều bài một lần; ghi buổi chạy và tính đúng tốc độ; biểu đồ đúng.
- **Việc cần làm:** thêm, tick, lọc; việc lặp chỉ tạo đúng một lần kế tiếp.
- **Cả web:** lint, test, build đạt; kiểm tra trên máy tính và cỡ điện thoại; không còn code của phần đã bỏ.

## 7. Để người làm tự quyết

Bố cục chi tiết và nội dung bên trong từng class, miễn đúng tên file, chữ ký và quy tắc trong kế hoạch.
