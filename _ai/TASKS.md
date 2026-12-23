# Bảng việc

Trạng thái: TODO, DOING, REVIEW, DONE. Người làm, Dự phòng, Review ghi Claude, Codex hoặc Gemini.

| Task                                   | Người làm | Dự phòng | Review | Nhánh | Trạng thái |
| -------------------------------------- | --------- | -------- | ------ | ----- | ---------- |
| task-01 Đưa bản mới lên GitHub và main |           |          |        |       | TODO       |
| task-02 Sửa các lỗi nhỏ đã biết        |           |          |        |       | TODO       |
| task-03 Sửa phiên bản Node tối thiểu   |           |          |        |       | TODO       |
| task-04 Đưa web lên mạng               |           |          |        |       | TODO       |

Các task này chưa có spec. Claude viết spec trước khi giao.

## Mô tả ngắn

**task-01.** `main` là bản cũ từ tháng 10. Bản mới nằm ở nhánh `night-ui` và `sap-xep-lai`, mới chỉ có trên máy. PR số 1 (`simplify/main` vào `main`) còn mở và đã nằm trong bản mới. Nhánh mặc định trên GitHub đang là `codex/mam-chung`. **Chưa xong task này thì đừng tạo nhánh từ `main`.**

**task-02.** Ghi lại từ các lần làm trước, cần kiểm lại trước khi sửa:

- Tập luyện: trục biểu đồ khối lượng có thể lẫn "kg" và "tấn".
- Tập luyện: ghi buổi theo lịch xong, có lúc phải sang tab khác rồi quay lại thì tab Lịch tập mới cập nhật.
- Việc cần làm: ô thêm việc chạy lại hiệu ứng mỗi lần đổi tab lọc.
- Chi tiêu: đổi tháng thì danh sách cũ còn hiện trong giây lát.
- Bé Mầm: nút Ghi vẫn bấm được khi đang lưu; thông báo "Mục N" còn lại sau khi đã bỏ hoặc sửa thẻ.
- Bé Mầm: ngày đã có cân nặng thì thẻ mới thay số cũ mà không báo trước.
- Phần mềm đọc màn hình chưa đọc rõ dấu ✓ trong lịch tập và lúc thẻ ghi hộ hiện ra.
- Vài bài test giao diện chỉ chờ tối đa 1 giây nên báo lỗi giả khi máy bận.
- `docs/API.md` chưa có phần ghi hộ của Bé Mầm (`POST /api/mascot/parse`).

**task-03.** `package.json` ghi Node từ 20, nhưng thư viện Gemini cần từ 22. Máy này và Docker dùng 24.

**task-04.** Đã có hướng dẫn trong `docs/`, chưa làm. Cấu hình triển khai chưa có `GEMINI_API_KEY`. Cần chủ dự án chọn nơi đặt web.
