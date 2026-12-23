# Bảng việc

Trạng thái: TODO, DOING, REVIEW, DONE. Người làm, Dự phòng, Review ghi Claude, Codex hoặc Gemini.

| Task                                           | Người làm | Dự phòng | Review | Nhánh                | Trạng thái |
| ---------------------------------------------- | --------- | -------- | ------ | -------------------- | ---------- |
| task-01 Đưa bản mới lên GitHub và main         | Claude    |          |        | sap-xep-lai          | DONE       |
| task-02 Sửa các lỗi nhỏ đã biết                |           |          |        |                      | TODO       |
| task-03 Sửa phiên bản Node tối thiểu           |           |          |        |                      | TODO       |
| task-04 Đưa web lên mạng                       |           |          |        |                      | TODO       |
| task-05 Việc hết hạn, kéo thả, Biểu đồ lên đầu | Codex     | Claude   | Gemini | task-05-viec-can-lam | DOING      |
| task-06 Đồng hồ lật góc phải                   | Gemini    | Claude   | Codex  | task-06-dong-ho-lat  | DOING      |
| task-07 Bấm giờ cho từng việc                  | Codex     | Claude   | Gemini | task-07-bam-gio-viec | TODO       |

Task-02 đến task-04 chưa có spec. Claude viết spec trước khi giao.

## Mô tả ngắn

**task-01.** Đã gộp vào `main` ngày 2026-12-23. Nhánh mặc định trên GitHub đã là `main`.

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

**task-05 và task-06.** Làm song song được: mỗi AI một thư mục riêng, hai spec không sửa chung file nào.

**task-07.** Chờ task-05 và task-06 gộp vào `main` rồi mới bắt đầu, vì dùng lại phần của cả hai.
