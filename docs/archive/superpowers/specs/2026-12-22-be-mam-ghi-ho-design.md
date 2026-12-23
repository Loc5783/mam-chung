# Bé Mầm ghi hộ bằng AI

Ngày 22/12/2026. Mình đưa người dùng ba mức cho Bé Mầm có AI: câu nói theo ngày, trò chuyện, trò chuyện + ghi hộ, kèm lời hứa "Bạn chọn mức nào, mình làm luôn theo mức đó". Người dùng trả lời "ghi hộ thôi". Mình hiểu "thôi" là chỉ ghi hộ, không hỏi đáp số liệu. Vì đã hứa làm luôn, thiết kế này được viết ra rồi làm ngay.

## Ý định

- Người dùng thích bấm vào Bé Mầm và muốn gắn AI vào đó.
- Ghi nhanh bằng một câu tự nhiên, ví dụ "ăn trưa 45k, mai mua sữa", thay vì mở từng form.

## Mục tiêu

- Bấm Bé Mầm mở khung "Bé Mầm ghi hộ".
- Gõ một câu, Claude tách ra các mục: khoản chi, khoản thu, việc cần làm, cân nặng. Một câu có thể có nhiều mục.
- Mỗi mục hiện thành một thẻ sửa được. Chỉ ghi khi bấm Lưu.
- Khi chưa nối tài khoản Claude, mất mạng hay hết tiền, web báo rõ lý do. Bé Mầm vẫn nói các câu có sẵn như cũ.

## Không làm

- Hỏi đáp số liệu, trò chuyện nhiều lượt (mức 2 đã bỏ).
- Ghi buổi tập tạ (nhiều bài, hiệp, kg, số lần): vẫn ghi ở trang Tập luyện.
- Số đo vòng: chỉ ghi cân nặng.
- Nói bằng giọng, lưu lại các câu đã gõ.
- Công tắc "Bé Mầm dùng AI" trong Cài đặt: ghi hộ chỉ gửi đi câu người dùng tự gõ, nên không cần.

## Không được xảy ra

- AI tự ghi khi người dùng chưa bấm Lưu.
- Khóa hay đăng nhập Claude lộ ra trình duyệt.
- Lịch sử chi tiêu, việc hay số đo bị gửi cho Anthropic. Chỉ gửi câu đã gõ, tên các danh mục và ngày hôm nay.
- Tiền tăng vọt mà không ai biết.

## Ràng buộc

- Đăng nhập Claude chỉ nằm ở máy chủ. Người dùng tự nối bằng `ant auth login`, hoặc tự đặt `ANTHROPIC_API_KEY` trong `apps/api/.env`. Không ai đọc hay sửa `.env` thay người dùng.
- Mẫu Claude Opus 5.5 (`claude-opus-5-5`), effort `low`, có server-side fallback `"default"`.
- Tối đa 30 lần ghi hộ mỗi ngày theo giờ của người dùng. Bộ đếm nằm trong bộ nhớ máy chủ, khởi động lại thì đếm lại. Chỉ tính lần đã tới được Claude và có trả lời.
- Câu dài tối đa 500 ký tự.
- Tài liệu và bài kiểm tra không chứa số liệu thật của người dùng.

## Cách làm đã cân nhắc

1. **Claude đọc câu (chọn).** Máy chủ gửi câu, tên danh mục và ngày hôm nay cho Claude, nhận về danh sách mục theo khuôn JSON cố định (structured outputs), kiểm lại rồi trả cho web. Hiểu câu tự nhiên và cách nói tắt ("1 củ", "45 nghìn", "hôm qua", "thứ 6"). Tốn tiền, cần mạng và tài khoản.
2. **Web tự đọc câu bằng quy tắc.** Miễn phí, không gửi gì ra ngoài, chạy không cần mạng. Nhưng chỉ hiểu vài mẫu câu cố định và dễ chọn sai danh mục. Bỏ, vì người dùng muốn gắn AI.
3. **Trò chuyện + ghi hộ.** Bỏ, vì người dùng chọn "ghi hộ thôi".

## Web

- **Bấm Bé Mầm:** vẫn nảy, kêu "pop", bắn pháo giấy và nói một câu ngẫu nhiên như cũ. Thêm: mở khung "Bé Mầm ghi hộ" nằm dưới vòng tròn, trên các nút "Ghi khoản mới". Mở ra thì con trỏ nằm sẵn trong ô gõ.
- **Ô gõ:** chữ mờ "Ví dụ: ăn trưa 45k, mai mua sữa, cân 68,5kg". Nút "Ghi". Enter cũng là Ghi. Có nút đóng khung.
- **Đang đọc:** nút Ghi bận, Bé Mầm nói "Để mình xem nào… ✍️".
- **Kết quả:** mỗi mục một thẻ sửa được, có nút bỏ thẻ.
  - Khoản chi hoặc thu: Chi/Thu, số tiền, danh mục (theo loại), ngày, ghi chú.
  - Việc: tên, hạn (có thể trống), lặp lại (chỉ khi có hạn), quan trọng.
  - Cân nặng: số kg (cho dấu phẩy), ngày.
- **"Lưu N mục":** lưu lần lượt qua đúng đường ghi sẵn có của web (`POST /ledger/entries`, `POST /todos`, `PUT /training/body-weight/:date`). Mục nào lưu xong thì thẻ đó biến mất. Gặp lỗi thì dừng, giữ lại các thẻ chưa lưu và hiện lỗi. Lưu hết thì Bé Mầm nói "Xong! Đã ghi N mục ✨", kêu "pop", bắn pháo giấy nhỏ, và vòng tròn cập nhật số mới.
- **"Hủy":** bỏ hết thẻ, giữ câu đã gõ.
- **Không tách được mục nào:** "Mình chưa hiểu câu này. Bạn ghi kèm số tiền hoặc tên việc nhé, ví dụ "ăn trưa 45k"."
- **Lỗi:** hiện lời báo của máy chủ.

## Máy chủ

- `POST /api/mascot/parse`, thân `{ text }`, trả `{ items }`. Cần đăng nhập như mọi đường khác.
- Đọc danh mục và múi giờ của người dùng, tính ngày hôm nay, rồi mới gọi Claude (không giữ giao dịch cơ sở dữ liệu trong lúc chờ Claude).
- Khuôn JSON gồm bốn loại mục. Danh mục là một trong các tên có sẵn của đúng loại chi hoặc thu. Máy chủ đổi tên danh mục thành mã danh mục.
- Kiểm lại từng mục: số tiền là số nguyên lớn hơn 0, ngày đúng dạng, tên việc từ 1 tới 200 ký tự, cân nặng lớn hơn 0 và tối đa 500 kg. Mục sai thì bỏ. Ngày sai thì dùng hôm nay (hạn của việc thì để trống).
- Claude từ chối trả lời: trả về 0 mục.
- Lỗi trả cho web, kèm lời báo tiếng Việt:
  - chưa nối tài khoản (thiếu đăng nhập, 401, 403): 503 `AI_NOT_CONNECTED`;
  - hết tiền (402): 503 `AI_NO_CREDIT`;
  - Claude đang bận (429, 529): 503 `AI_BUSY`;
  - mất mạng: 503 `AI_OFFLINE`;
  - lỗi khác: 502 `AI_FAILED`;
  - quá 30 lần trong ngày: 429 `AI_DAILY_LIMIT`.

## Tiền

Ước tính 200–500 đ mỗi lần ghi hộ với Claude Opus 5.5.

## Mình tự quyết (người dùng chưa nói)

- Bấm Bé Mầm khi khung đang mở thì khung vẫn mở. Chỉ nút đóng mới đóng khung, để lỡ chạm Bé Mầm cho vui cũng không mất các thẻ đang sửa.
- Mỗi lần bấm Ghi, các thẻ cũ được thay bằng thẻ của câu mới.
- Loại chi hoặc thu chưa có danh mục nào thì không đưa cho Claude chọn.
- Lưu hết thì xóa câu đã gõ, khung vẫn mở để ghi tiếp.
- Trên màn hình hẹp, khung nằm dưới các thẻ số liệu. Mở khung thì con trỏ vào ô gõ, nên trình duyệt tự cuộn tới.
- Cân nặng cho ngày mai: máy chủ báo lỗi lúc lưu như form số đo, thẻ giữ lại để sửa ngày.
- Việc không có hạn thì không lặp lại.

## Để người làm tự quyết

Lời dặn gửi Claude, tên file, cách chia bài kiểm tra, cách sắp xếp thẻ trên màn hình hẹp.
