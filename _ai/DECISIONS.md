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
