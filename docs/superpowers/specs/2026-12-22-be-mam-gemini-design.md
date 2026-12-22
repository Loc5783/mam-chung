# Bé Mầm ghi hộ bằng Gemini

Ngày 22/12/2026. Tài khoản Claude Console của người dùng chưa có tiền, nên Bé Mầm chưa ghi hộ được. Người dùng hỏi có cách nào không mất phí, rồi hỏi về Gemini API. Mình đưa cách dùng gói miễn phí của Gemini, kèm điều khoản: ở gói này Google được dùng câu gửi đi để cải thiện AI, và người của Google có thể đọc. Người dùng trả lời "Dùng Gemini". Thiết kế này ghi lại đề xuất đã được duyệt.

## Ý định

- Bé Mầm ghi hộ được mà không tốn tiền.

## Mục tiêu

- Có khóa Gemini trong `apps/api/.env` thì máy chủ dùng Gemini đọc câu ghi hộ. Không có khóa thì dùng Claude như cũ.
- Khung ghi hộ, các thẻ và nút Lưu trên web giữ nguyên.
- Các lỗi hay gặp ở gói miễn phí được báo rõ: khóa sai, hết lượt, Gemini bận, mất mạng.

## Không làm

- Công tắc chọn AI trên web hay trong Cài đặt.
- Tự chuyển sang Claude khi Gemini lỗi, hay ngược lại.
- Gói trả tiền của Gemini, đếm số lượt miễn phí còn lại.

## Không được xảy ra

- Khóa Gemini lộ ra trình duyệt, vào git hay vào cuộc trò chuyện.
- Gửi cho Google thứ gì ngoài câu đã gõ, tên các danh mục và ngày hôm nay.
- Bài kiểm tra đọc khóa thật trong `apps/api/.env` hay gọi Gemini thật.
- Câu người dùng gõ bị ghi vào log.

## Ràng buộc

- Người dùng tự tạo khóa ở Google AI Studio và tự thêm dòng `GEMINI_API_KEY=` vào `apps/api/.env`. Không ai đọc hay sửa `.env` thay người dùng.
- Mẫu `gemini-3.5-flash-lite`: bản ổn định, miễn phí ở gói miễn phí, Google khuyên dùng cho dự án mới.
- Thư viện chính thức `@google/genai` 3.12, cần Node 22 trở lên. Máy đang có Node 24.
- Giới hạn 30 lần mỗi ngày và câu dài tối đa 500 ký tự giữ như cũ.

## Cách làm đã cân nhắc

1. **Gemini đọc thay Claude khi có khóa** (đã chọn). Thêm một bộ đọc câu cho Gemini, dùng chung lời dặn và khuôn JSON với Claude. Máy chủ chọn bộ đọc lúc khởi động. Web không đổi. Sau này muốn quay lại Claude chỉ cần xóa dòng khóa.
2. Đổi hẳn sang Gemini, bỏ Claude. Ít code hơn, nhưng muốn quay lại Claude thì phải viết lại.
3. Gọi Gemini bằng `fetch` tự viết. Không thêm gói nào, nhưng phải tự lo thử lại, hết giờ và đọc lỗi.

Thư viện có hai cách gọi. `interactions.create` là cách mới, Google khuyên dùng cho code mới. `models.generateContent` vẫn được hỗ trợ đầy đủ. Mình chọn `generateContent`, vì lỗi của nó là lớp `ApiError` có mã HTTP và được xuất ra để bắt. Mình đã chạy nó với máy chủ giả để xem nó gửi gì và báo lỗi ra sao. Cách mới không xuất lớp lỗi, và mặc định lưu cuộc gọi lại phía Google.

## Máy chủ

- `prompt.ts`: lời dặn và khuôn JSON chung cho hai bộ đọc, chuyển nguyên từ `claude.reader.ts`. Trường `kind` đổi `const` thành `enum` một giá trị, vì tài liệu Gemini không nói có hỗ trợ `const`. Với Claude hai cách nghĩa như nhau.
- `gemini.reader.ts`: `GeminiReader` gọi `models.generateContent` với `systemInstruction`, `responseMimeType: "application/json"`, `responseJsonSchema`, `thinkingLevel: LOW` và `maxOutputTokens: 4096`.
  - Câu bị chặn vì an toàn (`promptFeedback.blockReason`, hoặc `finishReason` là SAFETY, BLOCKLIST, PROHIBITED_CONTENT, SPII) trả về danh sách rỗng, như khi Claude từ chối.
  - `finishReason` khác STOP, không có chữ, chữ không phải JSON hay thiếu `items` thì báo AI_FAILED.
- Thử lại: tối đa 2 lần gọi khi Gemini lỗi 500, 502, 503, 504 hay quá 25 giây. Hết lượt (429) thì báo ngay, không thử lại.
- Log: tên lỗi, mã HTTP, mã lỗi và lời báo của Google, cắt còn 300 ký tự. Không ghi câu đã gõ.
- `environment.ts`: `GEMINI_API_KEY` không bắt buộc, cắt khoảng trắng, để trống coi như không có.
- `index.ts`: `pickReader(khóa)` chọn bộ đọc, rồi ghi log "Bé Mầm ghi hộ dùng Gemini" hoặc "… dùng Claude" lúc khởi động. Log không in khóa.
- `tests/setup.ts`: đặt `GEMINI_API_KEY` rỗng, để bài kiểm tra không lấy khóa trong `.env`.

| Gemini trả về                   | Mã                     | Lời báo                                                                                                  |
| ------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------- |
| 401, 403, hoặc 400 nói khóa sai | AI_NOT_CONNECTED (503) | Khóa Gemini không dùng được. Bạn kiểm tra lại dòng GEMINI_API_KEY trong file apps/api/.env nhé.          |
| 429                             | AI_QUOTA (503)         | Gemini đã hết lượt miễn phí. Bạn thử lại sau ít phút, hoặc sau 15 giờ chiều nếu đã hết lượt của hôm nay. |
| 500, 502, 503, 504, quá giờ     | AI_BUSY (503)          | Gemini đang bận. Bạn thử lại sau ít phút nhé.                                                            |
| Không kết nối được              | AI_OFFLINE (503)       | Máy chủ không kết nối được tới Gemini. Bạn kiểm tra mạng rồi thử lại nhé.                                |
| Lỗi khác                        | AI_FAILED (502)        | Bé Mầm chưa đọc được câu này. Bạn thử lại nhé.                                                           |

Lượt miễn phí theo ngày được làm mới lúc nửa đêm giờ Thái Bình Dương, tức 15 giờ chiều giờ Việt Nam vào mùa đông và 14 giờ vào mùa hè. Vì vậy câu "sau 15 giờ chiều" đúng quanh năm.

## Mình tự quyết (người dùng chưa nói)

- Thinking `LOW` thay cho mặc định `MINIMAL` của Flash-Lite, để Gemini tính ngày như "thứ 6 tuần sau" cẩn thận hơn. Nếu sai: trả lời chậm hơn một chút.
- Không gửi `store: false`. Trường này chưa thử được với Gemini thật, gửi sai có thể làm hỏng mọi lần gọi. Nếu sai: AI Studio có thể lưu nhật ký các lần gọi, nếu dự án bật tính năng này.
- Dùng bản API mặc định của thư viện (`v1`). Nếu sai: lần gọi thật đầu tiên báo lỗi 400, log ghi lý do, sửa một dòng.
- Ghi lời báo lỗi của Google vào log, để biết vì sao lần gọi thật đầu tiên hỏng. Nếu sai: lời báo nào có trích lại yêu cầu sẽ đưa một phần yêu cầu vào log trên máy.
- Mã mới AI_QUOTA dùng HTTP 503 như các lỗi khác của AI, để web không lẫn với giới hạn 30 lần/ngày (429) của chính Bé Mầm.

## Để người làm tự quyết

- Tên hàm phụ, cách viết bài kiểm tra.

## Chưa kiểm được

- Chưa gọi Gemini thật vì chưa có khóa. Khi người dùng thêm khóa, lần ghi hộ đầu tiên sẽ cho biết Gemini có nhận khuôn JSON không, và có đọc chuẩn "2tr5", "hôm qua" không.
