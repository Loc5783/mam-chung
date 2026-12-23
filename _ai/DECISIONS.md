# Quyết định

Mỗi quyết định một dòng: ngày, chọn gì, vì sao. Quyết định cũ hơn nằm trong `docs/archive/DECISIONS.md`.

- 2026-12-21: Rút gọn web còn sổ chi tiêu, tập luyện, việc cần làm, vì chỉ một người dùng.
- 2026-12-21: Chạy trên máy thì vào thẳng, không đăng nhập; bản đưa lên mạng vẫn phải đăng nhập, để giữ an toàn.
- 2026-12-22: Bỏ chạy bộ khỏi giao diện vì ít dùng; máy chủ và dữ liệu giữ nguyên để sau này bật lại dễ.
- 2026-12-22: Có công tắc hiệu ứng chuyển động riêng, bật sẵn, không theo cài đặt Windows, vì Windows trên máy đang tắt hiệu ứng.
- 2026-12-22: Bé Mầm chỉ điền sẵn thẻ, chủ dự án bấm Lưu mới ghi, để AI đọc nhầm cũng không hỏng dữ liệu.
- 2026-12-22: Bé Mầm dùng Gemini khi có khóa, không có thì dùng Claude, vì Gemini có gói miễn phí.
- 2026-12-23: Ba AI làm chung theo `_ai/`; Claude điều phối, Codex và Gemini code và review, để không sửa chồng lên nhau.
- 2026-12-23: Nhánh chính là `main`, để mọi AI bắt đầu từ cùng một chỗ.
- 2026-12-23: Việc quá ngày sang tab "Hết hạn"; việc lặp bị bỏ lỡ thì tự có bản mới cho kỳ này, không tạo bù từng ngày, để "Hôm nay" chỉ có việc hôm nay.
- 2026-12-23: Bấm giờ thì đếm ngược khi việc có thời gian dự kiến, không có thì đếm tiến, vì nhiều việc được đặt tên kèm thời lượng.
- 2026-12-23: Codex và Gemini làm trong `E:\mam-chung-codex` và `E:\mam-chung-gemini`, vì web thật chạy thẳng từ code trong `E:\mam-chung`.
- 2026-12-23: Đồng hồ đứng yên khi cuộn và có nền đặc, để luôn xem được giờ mà không đè lên nút.
