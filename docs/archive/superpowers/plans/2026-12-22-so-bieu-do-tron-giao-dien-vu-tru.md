# Sổ có biểu đồ tròn và chia trang; kết hợp giao diện "vũ trụ": kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sổ có thêm thẻ biểu đồ tròn nằm cạnh thẻ tổng, và danh sách giao dịch chia trang 15 khoản. Web khoác giao diện của bản "vũ trụ" mà vẫn giữ mọi hiệu ứng và tính năng đã có.

**Architecture:** Chỉ sửa `apps/web`.

- **Sổ:**
  - Danh sách dùng `useQuery` với `page` và `limit: 15`, kèm `placeholderData: keepPreviousData` để đổi trang không nháy.
  - Thẻ biểu đồ dùng lại `Donut` ở chế độ chỉ có vòng.
- **Giao diện:**
  - Đổi màu, phông, khung trong `app.css`.
  - `lib/fun.ts` lo âm thanh (Web Audio), pháo giấy (một canvas tạo lúc cần) và lời Bé Mầm.
  - `Starfield` vẽ nền sao. `Mascot` vẽ Bé Mầm.

**Tech Stack:** React 18, React Router 6, TanStack Query 5, Vitest + Testing Library, CSS thuần.

**Spec:** `docs/archive/superpowers/specs/2026-12-22-so-bieu-do-tron-giao-dien-vu-tru-design.md`

## Global Constraints

- Giao diện tiếng Việt. Không sửa `apps/api`. Không đưa số liệu riêng của người dùng vào tài liệu hay test.
- **Phông:** Baloo 2 (600, 700, 800) cho tiêu đề, số, nút, menu. Nunito (400, 600, 700, 800) cho chữ thường. Cả hai qua Google Fonts.
- **Màu:**
  - Nền `#15112B`, thanh menu `#0E0B1E`.
  - Màu khu: hồng `#FF6B9D` cho home và finance, mint `#3CE8B5` cho fitness, vàng `#FFD166` cho tasks, trời `#38BDF8` cho settings.
  - Bảng màu biểu đồ giữ nguyên.
- **Âm thanh:**
  - Lưu ở khóa `mam-chung-sound`: `"off"` là tắt, không có khóa là bật.
  - Không có `AudioContext` thì im lặng.
- **Khi `isCalm()`** (công tắc hiệu ứng tắt): không pháo giấy, không thị sai, không hoạt ảnh nào (CSS `[data-motion="off"]` đã chặn).
- **Chia trang:** 15 khoản mỗi trang. Thanh số trang giữ trang đầu, trang cuối, trang hiện tại ±1, chỗ hở dùng "…".

## Review Focus

1. **Trang vượt quá số trang sau khi xóa.** Phải lùi về trang cuối, không hiện danh sách trống. Test ở Task 1.
2. **Đổi bộ lọc khi đang ở trang 3.** Phải về trang 1. Test ở Task 1.
3. **Công tắc hiệu ứng tắt.** Tick việc không tạo canvas pháo giấy. Test ở Task 3.
4. **Trình duyệt không có Web Audio.** Bấm, tick không lỗi. Test ở Task 3.
5. **Chuỗi ngày khi hôm nay chưa xong việc nào.** Phải tính từ hôm qua, không về 0. Test ở Task 4.

---

### Task 1: Sổ: biểu đồ tròn và chia trang

**Files:**

- Modify: `apps/web/src/features/ledger/{LedgerTab.tsx,api.ts}`
- Modify: `apps/web/src/components/charts/Donut.tsx`
- Create: `apps/web/src/components/ui/Pager.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/features.test.tsx`, `apps/web/src/test/lib.test.ts`

**Interfaces:**

- Produces:
  - `pageList(current: number, pages: number): (number | "gap")[]`
  - `Pager({ page, pages, onChange })`
  - `Donut` gains `legend?: boolean` (mặc định `true`). Export thêm `donutColor(index: number, firstColor = 0): string`.
  - `useEntries(params & { page: number })` trả về `useQuery<Page<Entry>>`.

- [ ] **Step 1: Viết test hỏng**
  - `lib.test.ts`, "số trang rút gọn":
    - `pageList(1, 1)` → `[1]`
    - `pageList(1, 5)` → `[1, 2, "gap", 5]`
    - `pageList(4, 7)` → `[1, "gap", 3, 4, 5, "gap", 7]`
    - `pageList(2, 3)` → `[1, 2, 3]`
  - `features.test.tsx`, "sổ chia trang 15 khoản, đổi lọc thì về trang 1":
    - fake trả `total: 40`;
    - có điều hướng "Chia trang";
    - bấm "Trang 2" thì gọi `get("/ledger/entries", { params: { month, page: 2, limit: 15 } })`;
    - đổi "Lọc danh mục" thì lần gọi kế có `page: 1`.
  - "trang đang xem vượt quá số trang thì lùi về trang cuối":
    - đang ở trang 3 (`total: 40`);
    - fake đổi sang `total: 30` rồi làm mới;
    - lần gọi kế có `page: 2`.
  - "sổ có thẻ tỉ lệ chi, thanh ngang cùng màu lát":
    - có vùng ảnh "Tỉ lệ chi theo danh mục";
    - màu nền thanh thứ nhất bằng `donutColor(0)`.
- [ ] **Step 2: Chạy test, thấy hỏng.** `npm test -w @mam-chung/web -- lib features`
- [ ] **Step 3: Làm**
  - `pageList` và `Pager` đặt trong `components/ui/Pager.tsx`.
  - `Pager` là `<nav aria-label="Chia trang">` gồm nút "Trang trước", các số trang (nút có `aria-label="Trang N"`, trang hiện tại có `aria-current="page"`) và nút "Trang sau".
  - `LedgerTab`:
    - giữ `page` trong state, về 1 khi đổi tháng, tìm hoặc lọc;
    - khi `page > pages` thì `setPage(pages)`;
    - khi đổi trang thì cuộn thẻ danh sách vào tầm nhìn;
    - `key={page}` trên danh sách để các dòng chạy vào.
  - Thẻ tổng và thẻ "Tỉ lệ chi" nằm trong `.ledger-top`:
    - lưới `3fr 1fr` khi khung từ 760 px, nhỏ hơn thì xếp chồng;
    - đo bằng container query.
- [ ] **Step 4: Chạy lại test, thấy đạt**, rồi chạy cả bộ web.
- [ ] **Step 5: Commit** `feat(web): add the spending share ring and page the entries by 15`

### Task 2: Giao diện: phông, màu, thẻ, nút 3D, menu, thông báo, hộp thoại

**Files:**

- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/src/app/App.tsx`
- Modify: `apps/web/src/components/ui/index.tsx` (Toast)
- Test: `apps/web/src/test/app.test.tsx`

**Interfaces:**

- Produces: các lớp CSS `.brand-mark`, `.brand-tagline`, `.tip` dùng trong `App.tsx`.

- [ ] **Step 1: Viết test hỏng**
  - `app.test.tsx`, "thanh menu có khẩu hiệu và mẹo nhỏ": thấy "Cùng lớn mỗi ngày ✨" và "✨ Mẹo nhỏ".
- [ ] **Step 2: Chạy test, thấy hỏng.**
- [ ] **Step 3: Làm**
  - Đổi `@import` phông, các biến `:root` và màu khu.
  - Viết lại các khối `.card`, `.button-*`, ô nhập, `.tabs`/`.segmented`, `.sidebar`, `.toast`, `.modal`, thanh cuộn, `::selection` theo spec.
  - Logo dùng SVG mầm hai lá như bản kia.
- [ ] **Step 4: Chạy lại test, thấy đạt.** Chạy cả bộ, rồi xem trên bản demo ở 1280 px và 375 px.
- [ ] **Step 5: Commit** `feat(web): wear the cosmic look: fonts, colours, glass cards, 3D buttons`

### Task 3: Âm thanh, pháo giấy, nền sao, công tắc âm thanh

**Files:**

- Create: `apps/web/src/lib/fun.ts`
- Create: `apps/web/src/components/fun/Starfield.tsx`
- Modify: `apps/web/src/app/App.tsx`, `apps/web/src/components/ui/index.tsx` (Tabs: tiếng click)
- Modify: `apps/web/src/features/settings/SettingsPage.tsx`
- Test: `apps/web/src/test/lib.test.ts`, `apps/web/src/test/app.test.tsx`

**Interfaces:**

- Produces:
  - `soundOn(): boolean`
  - `setSound(on: boolean): void`
  - `useSound(): [boolean, (on: boolean) => void]`, đồng bộ mọi chỗ dùng.
  - `play(name: "pop" | "uncheck" | "click" | "star" | "cheer"): void`
  - `burst(x: number, y: number, count?: number, colors?: string[]): void`
  - `burstAt(element: Element, count?: number, colors?: string[]): void`
  - `celebrate(): void`: hai chùm lớn, tiếng "cheer", rồi `cheer("Nở hoa rồi! Bạn giỏi quá đi! 🌸🎉")`.
  - `cheer(quote: string): void` và `onCheer(listener): () => void`.

- [ ] **Step 1: Viết test hỏng**
  - "âm thanh vui nhộn": mặc định bật; `setSound(false)` thì có khóa `"off"`.
  - "play tạo nốt khi bật, im khi tắt": stub `AudioContext` đếm `createOscillator`.
  - "không có Web Audio thì im lặng": `play("pop")` không ném lỗi.
  - "pháo giấy không chạy khi tắt hiệu ứng": `setMotion(false)`, rồi `burst(10, 10)` thì không có `canvas` trong `body`.
  - `app.test.tsx`, "cài đặt tắt và bật âm thanh vui nhộn".
- [ ] **Step 2: Chạy test, thấy hỏng.**
- [ ] **Step 3: Làm**
  - Pháo giấy:
    - canvas cố định gắn vào `body` lúc bắn lần đầu;
    - không có `getContext` thì bỏ qua;
    - vòng `requestAnimationFrame` dừng khi hết hạt.
  - Hạt và nốt nhạc theo đúng bản kia:
    - trọng lực 0,18, ma sát 0,985, mờ 0,018 mỗi khung;
    - tần số các nốt như bản kia.
  - `Starfield`:
    - 36 chấm, kích thước 2–5,5 px, nhịp lấp lánh 2,4–5,9 s;
    - thị sai ±9 px, bỏ qua khi `isCalm()`.
  - Menu và Tabs phát tiếng "click".
- [ ] **Step 4: Chạy lại test, thấy đạt**, rồi chạy cả bộ.
- [ ] **Step 5: Commit** `feat(web): add sounds, confetti and a twinkling starfield`

### Task 4: Tổng quan: Bé Mầm, vòng sáng, thẻ số liệu, câu động viên, chuỗi ngày

**Files:**

- Create: `apps/web/src/features/home/{Mascot.tsx,cheer.ts}`
- Modify: `apps/web/src/features/home/{HomePage.tsx,Rings.tsx}`
- Test: `apps/web/src/test/lib.test.ts`, `apps/web/src/test/app.test.tsx`

**Interfaces:**

- Produces:
  - `cheerLine({ left, done, trainedToday }): string` (câu theo spec).
  - `streakDays(days: { date: string; done: number }[], today: string): number`
  - `Mascot({ happy, bloom, lifting })`
- Consumes:
  - `burstAt`, `play`, `onCheer` từ Task 3;
  - `useSound` cho nút loa.

- [ ] **Step 1: Viết test hỏng**
  - "câu động viên theo số việc": 5 trường hợp của spec, cả trường hợp đã tập hôm nay.
  - "chuỗi ngày chăm chỉ":
    - các ngày liền nhau → đúng số ngày;
    - hôm nay 0 thì tính từ hôm qua;
    - đứt ở giữa thì dừng;
    - không ngày nào → 0.
  - `app.test.tsx`, "tổng quan có Bé Mầm, câu động viên và huy hiệu chuỗi":
    - có nút "Bé Mầm";
    - bấm thì có bong bóng (role `status`) chứa một trong 6 câu;
    - thấy câu động viên;
    - thấy "🔥 2 ngày chăm chỉ" với fake `/todos/stats` có hôm nay và hôm qua đều `done > 0`.
  - "thẻ tập luyện hiện tên bài của buổi gần nhất".
- [ ] **Step 2: Chạy test, thấy hỏng.**
- [ ] **Step 3: Làm**
  - `Mascot`:
    - SVG từ bản kia: cuống, hai lá, thân, băng đô, mặt thường và mặt vui, hoa, tạ;
    - nút có `aria-label="Bé Mầm"`;
    - bong bóng là `role="status"`;
    - nảy bằng lớp `boing`.
  - `Rings`:
    - thêm quầng sáng, đầu nét bo tròn và biểu tượng ở đỉnh mỗi vòng;
    - đặt Bé Mầm cùng thứ, ngày vào giữa;
    - thẻ số liệu có chấm nhấp nháy và ô biểu tượng.
  - `HomePage`:
    - chip ngày, nút loa và huy hiệu nằm ở đầu trang;
    - câu động viên đặt dưới tiêu đề.
- [ ] **Step 4: Chạy lại test, thấy đạt**, rồi chạy cả bộ.
- [ ] **Step 5: Commit** `feat(web): bring Bé Mầm, glowing rings, cheer line and streak to the home page`

### Task 5: Việc cần làm: ô tick lò xo, gạch vẽ dần, sao xoay, chúc mừng

**Files:**

- Modify: `apps/web/src/features/todos/{TodoList.tsx,TodoAdd.tsx}`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/features.test.tsx`

**Interfaces:**

- Consumes: `burstAt`, `play`, `celebrate` từ Task 3.

- [ ] **Step 1: Viết test hỏng**
  - "tick xong việc cuối cùng thì chúc mừng":
    - danh sách chỉ còn 1 việc chưa xong;
    - tick nó thì `onCheer` nhận "Nở hoa rồi! Bạn giỏi quá đi! 🌸🎉".
  - "tick khi còn việc khác thì không chúc mừng".
- [ ] **Step 2: Chạy test, thấy hỏng.**
- [ ] **Step 3: Làm**
  - Tick: `play("pop")` và `burstAt(ô tick)`. Nếu không còn việc chưa xong khác thì thêm `celebrate()`.
  - Bỏ tick: `play("uncheck")`.
  - Gắn sao: `play("star")`, `burstAt` màu vàng, lớp `spin`.
  - Thêm việc: `play("pop")`.
  - CSS:
    - ô tick `appearance: none`, viền vàng, khi tick thì nảy và có quầng;
    - `.done-text` và `li.finishing` vẽ vạch vàng bằng `::after`.
- [ ] **Step 4: Chạy lại test, thấy đạt**, rồi chạy cả bộ.
- [ ] **Step 5: Commit** `feat(web): springy ticks, drawn strike-through, spinning stars and a cheer`

## Kiểm tra cuối

Chạy từ thư mục gốc. Kết quả đạt là mọi lệnh thoát với mã 0:

- `npm run lint`
- `npm run format:check`
- `npm test -w @mam-chung/web`
- `npm run build`
- `npm run check:pwa`

Sau đó xem trên bản demo ở 1280 px và 375 px, với công tắc hiệu ứng lúc bật và lúc tắt. Bảng điều khiển trình duyệt không được báo lỗi.
