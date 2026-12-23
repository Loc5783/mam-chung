# Thiết kế: Buổi tập theo lịch, dấu "Đã sửa" và phân tích tập tạ

Ngày 2026-12-22. Trạng thái: **đã duyệt** (chủ dự án: "mình thấy oke rồi làm đi").

Ký hiệu: **[Bạn]** là điều chủ dự án đã nói; **[Đề xuất]** là lựa chọn của người thiết kế, đã được duyệt cùng bản này.

## 1. Mục đích

- [Bạn] Ghi một buổi từ lịch tập (ví dụ buổi "Thứ 2: Chân") thì Lịch sử phải ghi rõ là buổi đó.
- [Bạn] Buổi nào đã sửa thì phải hiện là đã sửa.
- [Bạn] Phần Tiến bộ phải phân tích theo số liệu khoa học, không chỉ xem số kg nặng nhất.

## 2. Hiện trạng

- Buổi tập không lưu nó thuộc ngày nào của lịch. Lịch sử chỉ hiện ngày và số phút. Tab Lịch tập không biết ngày nào đã ghi.
- Sửa buổi tập và buổi chạy đã có (bấm vào buổi trong Lịch sử), nhưng không để lại dấu. Mỗi lần sửa chỉ tăng `revision`.
- Tiến bộ chỉ vẽ hiệp nặng nhất mỗi ngày của một bài, nên không so được hai hiệp khác số lần.

## 3. Cách làm

**Đã chọn: lưu nhãn lịch cùng buổi tập, đánh dấu sửa ở backend, tính chỉ số ở backend.**

- Bỏ cách đoán ngày lịch từ danh sách bài: khi đổi bài thay thế hoặc tập thiếu bài thì đoán sai.
- Bỏ cách tính chỉ số trên web từ trang Lịch sử: Lịch sử chia trang, web không có đủ dữ liệu.

## 4. Chi tiết

### Nhãn buổi trong lịch

- Buổi tập có thêm `plan: { week: 1–5, day: 1–7 } | null`. `day` theo lịch: 1 là Thứ 2, 7 là Chủ nhật.
- Ghi từ lịch (nút "Ghi buổi này" hoặc "Điền cả buổi") thì tự gắn tuần và ngày đang chọn. Form ghi và form sửa có ô "Buổi trong lịch tập" để đổi hoặc chọn "Không theo lịch".
- Lịch sử hiện `Hôm nay · Tuần 1 · Thứ 2: Chân · 100 phút`.
- Tab Lịch tập: ngày đã ghi trong tuần đang xem có dấu tích, thẻ ngày hiện "Đã ghi dd/mm/yyyy", thẻ tuần hiện số buổi đã ghi trên số buổi có tập tạ.
- API mới `GET /api/training/plan-log` trả mọi buổi có nhãn: `{ items: { workoutId, date, week, day }[] }`, cũ nhất trước.

### Dấu "Đã sửa"

- Buổi tập và buổi chạy có thêm `editedAt` (giờ sửa gần nhất, hoặc `null`).
- Chỉ đặt `editedAt` khi số liệu đổi: với buổi tập là ngày, số phút, ghi chú, bài, hiệp, kg, số lần; với buổi chạy là ngày, quãng đường, thời gian, ghi chú. Chỉ đổi nhãn lịch thì không tính là sửa.
- Lịch sử hiện `· Đã sửa HH:mm` nếu sửa trong hôm nay, `· Đã sửa dd/mm/yyyy` nếu sửa ngày khác.

### Phân tích tập tạ

- **1RM ước tính** theo công thức Epley: `kg × (1 + số lần ÷ 30)`; 1 lần thì bằng chính số kg. Làm tròn 0,1 kg. `GET /progress/strength` giữ nguyên các trường cũ, thêm `e1rm` cho từng ngày (cao nhất trong ngày) và `bestE1rm` (cao nhất mọi lúc, kèm hiệp tạo ra nó). Bài không tạ thì `e1rm` là 0 và `bestE1rm` là `null`. Web vẽ đường 1RM ước tính, hiện kỷ lục 1RM, hiệp nặng nhất, và tỉ lệ so với cân nặng gần nhất nếu có ghi cân. Có dòng giải thích công thức, chính xác nhất khi ≤ 12 lần.
- **Số hiệp mỗi nhóm cơ mỗi tuần** so với mức 10–20 hiệp các tổng hợp nghiên cứu cho là hiệu quả để tăng cơ. Mỗi nhóm một dòng: thanh, số hiệp, khối lượng, và chữ "Chưa đủ", "Trong khoảng khuyên", "Nhiều hơn khuyên". Chọn tuần bằng nút tuần trước, tuần sau.
- **Tổng khối lượng mỗi tuần** (cộng kg × số lần): cột theo tuần, tuần này, tuần trước, phần trăm thay đổi, bảng số liệu theo tuần.
- API mới `GET /api/training/progress/weekly?range=` trả `{ weeks: { week, sessions, sets, volume, groups: { group, sets, volume }[] }[] }`. `week` là ngày Thứ 2 của tuần, đủ mọi tuần trong khoảng xem. Chỉ tính hiệp đã làm, không tính hiệp khởi động.
- Mọi chỉ số tính theo số mới nhất sau khi sửa.

### Dữ liệu thật

Buổi tập ghi ngày 22/12/2026 được ghi trước khi có nhãn. Sao lưu `.local/data` trước, rồi gắn nhãn "Tuần 1 · Thứ 2" qua API với đúng số liệu cũ, nên không hiện "Đã sửa".

## 5. Ngoài phạm vi

- Xem số cũ trước khi sửa (chỉ làm nếu chủ dự án yêu cầu sau).
- Ghi mức gắng sức (RIR, RPE) cho từng hiệp.
- Chia nhóm cơ nhỏ hơn (tay trước, tay sau) hoặc tính hiệp phụ cho bài nhiều khớp.
