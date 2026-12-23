# Bé Mầm ghi hộ bằng Gemini — kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khi có `GEMINI_API_KEY`, máy chủ dùng Gemini 3.5 Flash-Lite đọc câu ghi hộ. Không có khóa thì dùng Claude như cũ.

**Architecture:** Thêm `GeminiReader` (cài `SentenceReader`) bên cạnh `ClaudeReader`. Hai bộ đọc dùng chung lời dặn và khuôn JSON trong `prompt.ts`. `pickReader()` trong `modules/mascot/index.ts` chọn bộ đọc lúc khởi động theo `env.GEMINI_API_KEY`. Web không đổi.

**Tech Stack:** Express 4, zod 3, pino, jest + ts-jest, `@google/genai` 3.12 (`models.generateContent`).

**Spec:** `docs/archive/superpowers/specs/2026-12-22-be-mam-gemini-design.md`

## Global Constraints

- Mẫu `gemini-3.5-flash-lite`, `thinkingConfig.thinkingLevel: ThinkingLevel.LOW`, `maxOutputTokens: 4096`.
- HTTP: `timeout: 25_000`, `retryOptions: { attempts: 2, httpStatusCodes: [500, 502, 503, 504] }`.
- Lời báo lỗi đúng từng chữ như bảng trong spec.
- Không log câu đã gõ hay khóa.
- Bài kiểm tra không đọc `apps/api/.env` và không gọi mạng thật.
- Lệnh chạy một file test: `npm test -w @mam-chung/api -- <đường dẫn> --coverage=false`.

## Review Focus

1. Gemini thật không nhận `responseJsonSchema` ở bản API `v1`, hoặc không nhận một từ khóa của khuôn: lỗi 400 thành AI_FAILED, và log phải có lý do của Google. Chưa kiểm được khi chưa có khóa, sẽ kiểm ở lần người dùng thử đầu tiên.
2. Hết lượt miễn phí: phải báo ngay, không thử lại 5 lần như mặc định của thư viện. Test "hết lượt miễn phí (429) thì báo ngay, không thử lại" (Task 1).
3. Khóa trong `.env` có khoảng trắng hoặc để trống: cắt khoảng trắng, hoặc coi như không có. Test ở Task 2.
4. Gemini trả lời bị cắt (MAX_TOKENS) hoặc không phải JSON: báo AI_FAILED chứ không thành lỗi 500. Test ở Task 1.
5. `.env` có khóa thật lúc chạy bài kiểm tra: bài kiểm tra vẫn dùng Claude giả. `setup.ts` và test `pickReader` ở Task 2.

---

### Task 1: Gemini đọc câu ghi hộ

**Files:**

- Create: `apps/api/src/modules/mascot/prompt.ts`. Chuyển nguyên `weekdays`, `object`, `kind`, `date`, `outputSchema`, `instructions` từ `claude.reader.ts`, riêng `kind` dùng `enum: [name]`.
- Modify: `apps/api/src/modules/mascot/claude.reader.ts`: import từ `./prompt`.
- Modify: `apps/api/src/modules/mascot/types.ts`: chú thích của `SentenceReader` nói "the AI" thay cho "Claude".
- Modify: `apps/api/src/modules/mascot/tests/claude.reader.test.ts`: import `instructions`, `outputSchema` từ `../prompt`, đọc `kind.enum[0]`.
- Create: `apps/api/src/modules/mascot/gemini.reader.ts`
- Create: `apps/api/src/modules/mascot/tests/gemini.reader.test.ts`
- Modify: `apps/api/package.json`, `package-lock.json`: `@google/genai` ^3.12.0 (đã cài).

**Interfaces:**

- Consumes: `ReaderInput`, `SentenceReader` (`types.ts`), `AppError(status, code, message)`.
- Produces:
  - `class GeminiReader implements SentenceReader`, `constructor(client: GoogleGenAI)`.
  - `geminiHttpOptions(): HttpOptions`, trả đối tượng mới mỗi lần gọi, vì thư viện sửa đối tượng được truyền vào.
  - `geminiError(error: unknown): AppError`.

- [ ] **Step 1: Viết test.** Fake `fetch` qua `httpOptions.fetch`, client là `new GoogleGenAI({ apiKey: "test-key", httpOptions: { ...geminiHttpOptions(), fetch } })`.
  - "gọi Gemini 3.5 Flash-Lite với lời dặn, khuôn theo danh mục và thinking thấp":
    - URL chứa `models/gemini-3.5-flash-lite:generateContent`, header `x-goog-api-key` là `test-key`.
    - `contents[0].parts[0].text` là `"ăn trưa 45k"`.
    - `systemInstruction.parts[0].text` chứa `"Today is 2026-12-22, a Tuesday."` và `"Income categories: Lương"`.
    - `generationConfig`: `responseMimeType` là `"application/json"`, `thinkingConfig.thinkingLevel` là `"LOW"`, `maxOutputTokens` là 4096.
    - Khuôn: `items.items.anyOf[0].properties.category.enum` là `["Ăn uống", "Cà phê"]`, `kind.enum` là `["expense"]`.
    - Trả về đúng `items`.
  - "Gemini chặn câu vì an toàn thì trả về danh sách rỗng": `promptFeedback.blockReason: "SAFETY"` và `finishReason: "PROHIBITED_CONTENT"` đều cho `[]`.
  - "Gemini dừng giữa chừng hoặc trả lời sai khuôn thì báo chưa đọc được": `MAX_TOKENS`, chữ không phải JSON, `{"foo":1}` đều cho AppError `{ status: 502, code: "AI_FAILED" }`.
  - "khóa sai hoặc bị khóa thì báo kiểm tra khóa trong .env": 400 có `"API key not valid"` và 403 cho `{ status: 503, code: "AI_NOT_CONNECTED" }` với lời báo của spec. Một lỗi 400 khác cho AI_FAILED.
  - "hết lượt miễn phí (429) thì báo ngay, không thử lại": `AI_QUOTA` với lời báo của spec, `calls.length` là 1.
  - "Gemini quá tải thì thử lại một lần rồi báo bận": hai lần 503 cho `AI_BUSY`, `calls.length` là 2.
  - "quá giờ thì báo bận": `timeout: 50`, fetch treo tới khi bị hủy, cho `AI_BUSY`.
  - "mất mạng thì báo không kết nối được": fetch ném `TypeError("fetch failed")`, cho `AI_OFFLINE`, `calls.length` là 1.
- [ ] **Step 2: Chạy** `npm test -w @mam-chung/api -- src/modules/mascot/tests/gemini.reader.test.ts --coverage=false`. Expected: FAIL vì không tìm thấy `../gemini.reader`.
- [ ] **Step 3: Viết code.** Tạo `prompt.ts`, sửa `claude.reader.ts` và test Claude, viết `gemini.reader.ts` theo spec: bảng lỗi, danh sách lý do chặn, log không có câu.
- [ ] **Step 4: Chạy** `npm test -w @mam-chung/api -- src/modules/mascot --coverage=false`. Expected: PASS cả test Claude lẫn Gemini.
- [ ] **Step 5: Commit** `feat(api): Gemini đọc câu ghi hộ cho Bé Mầm`.

### Task 2: Chọn Gemini khi có khóa

**Files:**

- Modify: `apps/api/src/config/environment.ts`: thêm `GEMINI_API_KEY`.
- Modify: `apps/api/src/tests/environment.test.ts`
- Modify: `apps/api/src/modules/mascot/index.ts`: `pickReader` và log.
- Modify: `apps/api/src/tests/setup.ts`: `process.env.GEMINI_API_KEY = ""`.
- Test: `apps/api/src/modules/mascot/tests/gemini.reader.test.ts`, thêm phần chọn bộ đọc.

**Interfaces:**

- Consumes: `GeminiReader`, `geminiHttpOptions()` (Task 1), `ClaudeReader`.
- Produces: `pickReader(geminiKey: string | undefined): SentenceReader`, `env.GEMINI_API_KEY: string | undefined`.

- [ ] **Step 1: Viết test.**
  - environment: `GEMINI_API_KEY` thiếu hoặc là `"   "` cho `undefined`, `" abc "` cho `"abc"`.
  - "có khóa Gemini thì dùng Gemini, không có thì dùng Claude": `pickReader("test-key")` là `GeminiReader`, `pickReader(undefined)` là `ClaudeReader`.
- [ ] **Step 2: Chạy** hai file test. Expected: FAIL vì chưa có `GEMINI_API_KEY` và `pickReader`.
- [ ] **Step 3: Viết code.**
  - Schema: `GEMINI_API_KEY: z.string().trim().optional().transform((key) => key || undefined)`.
  - `pickReader`, và `createMascotRouter` dùng `pickReader(env.GEMINI_API_KEY)`.
  - Log `info` "Bé Mầm ghi hộ dùng Gemini" hoặc "Bé Mầm ghi hộ dùng Claude".
  - `setup.ts` đặt khóa rỗng.
- [ ] **Step 4: Chạy lại.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): Bé Mầm dùng Gemini khi có khóa`.

## Kiểm tra cuối

- `npm test -w @mam-chung/api`. Expected: exit 0.
- `npm run lint`, `npm run format:check`, `npm run build`. Expected: exit 0.
- Bản demo với máy chủ Gemini giả ở `http://127.0.0.1:4098`, đặt trong scratchpad, đọc câu bằng luật như máy chủ Claude giả. Chạy demo với `GEMINI_API_KEY=demo-fake-key GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:4098`. Expected:
  - log "Bé Mầm ghi hộ dùng Gemini";
  - gõ "ăn trưa 45k, mai mua sữa, cân 68,5kg" ra 3 thẻ;
  - câu làm máy chủ giả trả 429 hiện đúng lời báo hết lượt.
- Web thật: khởi động lại. Expected: health ok, log "Bé Mầm ghi hộ dùng Claude" vì chưa có khóa.
