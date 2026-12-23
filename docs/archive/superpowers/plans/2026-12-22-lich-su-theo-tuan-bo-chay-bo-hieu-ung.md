# Lịch sử theo tuần, bỏ chạy bộ, hiệu ứng chuyển trang: kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lịch sử tập chia theo tuần, web không còn phần chạy bộ, và có một công tắc hiệu ứng cùng hiệu ứng chuyển trang chạy từ trái sang.

**Architecture:** Chỉ sửa `apps/web`.

- **Lịch sử:** web tự nhóm theo tuần từ các trang `/training/history`, mỗi trang tải 100 buổi.
- **Chạy bộ:** gỡ khỏi giao diện. Kiểu `Run` chỉ giữ lại đủ để bỏ qua các buổi chạy cũ mà máy chủ vẫn gửi.
- **Hiệu ứng:** gồm ba phần.
  - Một công tắc lưu trong `localStorage`, gắn `data-motion` lên `<html>`.
  - Hàm `leave()` làm mờ nội dung cũ trong 150 ms rồi mới đổi trang hoặc tab.
  - Hook `useEntrance()` đặt trên `<main>`, cho từng mục mới chạy vào bằng Web Animations API.

**Tech Stack:** React 18, React Router 6 (BrowserRouter), TanStack Query 5, Vitest + Testing Library, CSS thuần.

**Spec:** `docs/archive/superpowers/specs/2026-12-22-lich-su-theo-tuan-bo-chay-bo-hieu-ung-design.md`

## Global Constraints

- Giao diện tiếng Việt. Số viết theo kiểu vi-VN qua `formatNumber`.
- Không sửa `apps/api`.
- Tuần tính từ thứ 2 đến chủ nhật.
- **Công tắc:** khóa `localStorage` là `mam-chung-motion`. Giá trị `"off"` nghĩa là tắt, không có khóa nghĩa là bật. Thẻ `<html>` mang `data-motion="on"` hoặc `data-motion="off"`.
- **Các hằng số hiệu ứng:**
  - Nội dung cũ mờ đi trong 150 ms và dịch sang phải 24 px.
  - Mỗi mục chạy vào trong 600 ms, từ bên trái 32 px. Thẻ (hộp) chỉ rõ dần trong 400 ms.
  - Hai mục liền nhau cách nhau 60 ms. Chỉ 10 mục đầu cách nhau; mục thứ 11 trở đi cùng bắt đầu ở 600 ms.
  - Nội dung được thêm trong vòng 700 ms tính từ đầu lượt thì chạy nối tiếp lượt đó.
- Không đưa số liệu riêng của người dùng vào tài liệu hay test.

## Review Focus

1. **Tuần bị cắt ở ranh giới trang tải.** Khi còn trang sau, ngăn cũ nhất có thể thiếu buổi, nên chưa được hiện để khỏi báo sai số buổi. Test ở Task 2.
2. **Bấm lại đúng trang hoặc tab đang mở.** Nội dung không được mờ đi rồi hiện lại. Test ở Task 4.
3. **Công tắc đang tắt.** Chuyển trang không bị trễ, không mục nào chạy. Test ở Task 3 và Task 4.
4. **Nội dung tải sau.** Khi khung chờ được thay bằng dữ liệu, các mục mới vẫn chạy vào. Còn phần tử thêm vào bên trong một mục đã có, như tooltip biểu đồ, thì không. Test ở Task 4.
5. **Ngăn tuần đang gập.** Các dòng bên trong không được chiếm lượt, để trang không chậm đi. Test ở Task 4.

---

### Task 1: Bỏ chạy bộ khỏi web

**Files:**

- Delete: `apps/web/src/features/training/RunForm.tsx`
- Modify: `apps/web/src/features/training/{TrainingPage,PlanTab,HistoryTab,ProgressTab}.tsx`, `api.ts`, `types.ts`
- Modify: `apps/web/src/features/home/HomePage.tsx`
- Modify: `apps/web/src/lib/format.ts`
- Test: `apps/web/src/test/{features.test.tsx,app.test.tsx,fakeApi.ts,lib.test.ts}`

**Interfaces:**

- Produces:
  - `type Run = { id: string; kind: "run"; date: string }`: buổi chạy cũ mà máy chủ còn gửi.
  - `workoutTitle(workout: Workout): string`, thay cho `activityTitle`.
  - `PlanTab` chỉ còn prop `onWorkout`.

- [ ] **Step 1: Viết test hỏng**

Thêm vào `describe("Tập luyện")` trong `features.test.tsx`:

```tsx
it("không còn chỗ ghi hay xem chạy bộ", async () => {
  localStorage.clear();
  open("/fitness?add=run");
  expect(await find(/Ghi tập tạ/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Ghi chạy bộ/ })).toBeNull();
  expect(screen.queryByLabelText("Quãng đường (km)")).toBeNull();
  // Thứ 4 vẫn dặn chạy sáng, chỉ không còn nút ghi.
  await click(screen.getByRole("radio", { name: "T4" }));
  expect(
    await screen.findByText("Sáng chạy nhẹ 20 phút, vẫn nói được thành câu."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Ghi chạy sáng/ })).toBeNull();
  await click(screen.getByRole("tab", { name: "Lịch sử" }));
  expect(await screen.findByText(/Đẩy ngực/)).toBeInTheDocument();
  expect(screen.queryByText(/km/)).toBeNull();
  await click(screen.getByRole("tab", { name: "Tiến bộ" }));
  expect(await screen.findByText("1RM ước tính cao nhất")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Chạy bộ" })).toBeNull();
});
```

Thêm vào `describe("Tài khoản và giao diện")` trong `app.test.tsx`:

```tsx
it("tổng quan không còn nút ghi chạy bộ", async () => {
  renderApp("/", true);
  expect(
    await screen.findByRole("link", { name: /Ghi tập tạ/ }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Ghi chạy bộ/ })).toBeNull();
});
```

- [ ] **Step 2: Chạy, thấy hỏng**

Run: `npm test -w @mam-chung/web -- features app -t "chạy bộ"`
Expected: FAIL, vì nút "Ghi chạy bộ" vẫn còn.

- [ ] **Step 3: Gỡ chạy bộ**

- **Kiểu và hàm dùng chung:**
  - `types.ts`: thu gọn `Run` như phần Interfaces, kèm chú thích. Bỏ `RunningProgress`.
  - `api.ts`: đổi thành `workoutTitle`, nối tên các bài bằng ", ".
- **Lịch sử (`HistoryTab.tsx`):**
  - Chỉ hiện các mục `kind === "strength"`.
  - Bỏ nhánh chạy bộ, `RunForm`, `Footprints`, `formatDuration`.
  - Xóa buổi luôn qua `/training/workouts/:id`.
- **Các trang khác:**
  - `TrainingPage.tsx`: bỏ nút "Ghi chạy bộ", `RunForm` và `onRun`.
  - `PlanTab.tsx`: bỏ prop `onRun` và nút "Ghi chạy sáng". Giữ đoạn hiện `day.morning`.
  - `ProgressTab.tsx`: bỏ thẻ `Running`.
  - `HomePage.tsx`: bỏ link "Ghi chạy bộ". Dòng "Gần nhất" chỉ ghép tên bài khi `last.kind === "strength"`; với buổi chạy cũ thì chỉ hiện ngày.
- **Dọn hàm thừa:** xóa `RunForm.tsx`. Bỏ `formatDuration`, `formatPace` khỏi `lib/format.ts` và bỏ test của hai hàm này trong `lib.test.ts`.
- **Dữ liệu test (`fakeApi.ts`):** thu gọn `run` theo kiểu mới, vẫn để trong `/training/history`. Bỏ reply `/training/progress/running`.
- **Test cũ (`features.test.tsx`):**
  - Xóa test "ghi buổi chạy và tính tốc độ".
  - Bỏ câu kiểm tra "Xa nhất", đổi tên test đó thành "tiến bộ hiện kỷ lục và 1RM ước tính".
  - Bỏ câu kiểm tra buổi chạy 30/11/2026 trong test lịch sử.

- [ ] **Step 4: Chạy lại**

Run: `npm test -w @mam-chung/web` rồi `cd apps/web && npx tsc --noEmit && npx eslint src`
Expected: tất cả đạt, exit 0.

- [ ] **Step 5: Commit**

```bash
git add -A -- apps/web && git commit -m "feat(web): take running out of the web"
```

### Task 2: Lịch sử theo tuần

**Files:**

- Modify: `apps/web/src/features/training/api.ts`, `WeeklyCards.tsx`, `planWeek.ts`, `HistoryTab.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/plan.test.ts`, `apps/web/src/test/features.test.tsx`

**Interfaces:**

- Consumes: `Workout`, `workoutTitle` (Task 1).
- Produces:
  - `mondayOf(day: string): string`: export từ `planWeek.ts`.
  - `weekLabel(monday: string): string` và `formatKg(kg: number): string`: chuyển từ `WeeklyCards.tsx` sang `api.ts`.
  - `type HistoryWeek = { monday: string; workouts: Workout[]; sets: number; volume: number }`.
  - `historyWeeks(workouts: Workout[]): HistoryWeek[]`: giữ thứ tự mới trước, khối lượng là Σ kg × số lần.
  - `weekTitle(monday: string, today: string): string`.
  - `weekSummary(week: HistoryWeek): string`.
  - Cấu trúc DOM:
    - `<div className="weeks">` chứa các `<details className="week">`. Chỉ ngăn đầu tiên có `open`.
    - Mỗi ngăn có `<summary>` gồm icon, `<span className="week-title">` và `<span className="muted">`.
    - Các dòng nằm trong `<ul className="rows">` như cũ.
    - `MoreButton` nằm trong `.weeks`.

- [ ] **Step 1: Viết test hỏng cho phần tính**

Thêm vào `plan.test.ts`:

```ts
describe("lịch sử theo tuần", () => {
  const lift = (date: string, sets: LiftSet[]): Workout => ({
    id: date,
    kind: "strength",
    date,
    durationMinutes: null,
    notes: "",
    revision: 0,
    exercises: [{ exerciseId: "bench", name: "Đẩy ngực", sets }],
    plan: null,
    editedAt: null,
  });
  it("gom buổi theo tuần thứ 2 đến chủ nhật, cộng hiệp và khối lượng", () => {
    const weeks = historyWeeks([
      lift("2026-12-22", [{ weight: 60, reps: 10 }]),
      lift("2026-12-21", [
        { weight: 0, reps: 12 },
        { weight: 50, reps: 12 },
      ]),
      lift("2026-12-20", [{ weight: 40, reps: 10 }]),
    ]);
    expect(
      weeks.map((w) => [
        w.monday,
        w.workouts.map((x) => x.date),
        w.sets,
        w.volume,
      ]),
    ).toEqual([
      ["2026-12-21", ["2026-12-22", "2026-12-21"], 3, 1200],
      ["2026-12-14", ["2026-12-20"], 1, 400],
    ]);
    expect(weekSummary(weeks[0])).toBe("2 buổi · 3 hiệp · 1.200 kg");
  });
  it("gọi tuần này, tuần trước, còn lại ghi ngày", () => {
    expect(weekTitle("2026-12-21", "2026-12-22")).toBe(
      "Tuần này · 21/12 – 27/12",
    );
    expect(weekTitle("2026-12-14", "2026-12-22")).toBe(
      "Tuần trước · 14/12 – 20/12",
    );
    expect(weekTitle("2026-12-07", "2026-12-27")).toBe("07/12 – 13/12");
  });
});
```

- [ ] **Step 2: Viết test hỏng cho giao diện**

Thêm vào `features.test.tsx`. `shiftDay`, `weekLabel`, `mondayOf`, `workout` và `run` được import từ các module tương ứng.

```tsx
const lift = (id: string, date: string, weight: number) => ({
  ...workout,
  id,
  date,
  plan: null,
  editedAt: null,
  exercises: [
    { exerciseId: "bench", name: "Đẩy ngực", sets: [{ weight, reps: 10 }] },
  ],
});
const history = (items: unknown[], total: number) =>
  vi
    .mocked(apiClient.get)
    .mockImplementation((url: string) =>
      url === "/training/history"
        ? Promise.resolve({ data: { items, total, page: 1, limit: 100 } })
        : fakeGet(url),
    );
it("lịch sử chia ngăn theo tuần, ngăn mới nhất mở", async () => {
  history(
    [
      lift("a", today, 40),
      lift("b", shiftDay(today, -7), 50),
      run,
      lift("c", shiftDay(today, -14), 60),
    ],
    4,
  );
  open("/fitness");
  await click(await screen.findByRole("tab", { name: "Lịch sử" }));
  const thisWeek = (
    await screen.findByText(`Tuần này · ${weekLabel(mondayOf(today))}`)
  ).closest("details")!;
  expect(thisWeek).toHaveAttribute("open");
  expect(thisWeek).toHaveTextContent("1 buổi · 1 hiệp · 400 kg");
  const lastWeek = screen.getByText(/^Tuần trước/).closest("details")!;
  expect(lastWeek).not.toHaveAttribute("open");
  expect(lastWeek).toHaveTextContent("1 buổi · 1 hiệp · 500 kg");
  expect(
    screen.getByText(weekLabel(mondayOf(shiftDay(today, -14)))),
  ).toBeInTheDocument();
  await click(within(lastWeek).getByText(/^Tuần trước/));
  expect(lastWeek).toHaveAttribute("open");
});
it("tuần cuối có thể chưa tải hết thì chờ Xem thêm", async () => {
  history([lift("a", today, 40), lift("c", shiftDay(today, -14), 60)], 150);
  open("/fitness");
  await click(await screen.findByRole("tab", { name: "Lịch sử" }));
  expect(await screen.findByText(/^Tuần này/)).toBeInTheDocument();
  expect(
    screen.queryByText(weekLabel(mondayOf(shiftDay(today, -14)))),
  ).toBeNull();
  expect(button("Xem thêm")).toBeInTheDocument();
});
```

- [ ] **Step 3: Chạy, thấy hỏng**

Run: `npm test -w @mam-chung/web -- plan features -t "tuần"`
Expected: FAIL, vì chưa có `historyWeeks` và chưa có ngăn tuần.

- [ ] **Step 4: Làm**

- Export `mondayOf`. Chuyển `weekLabel`, `formatKg` sang `api.ts`, rồi cho `WeeklyCards.tsx` import lại.
- Viết các hàm trong Interfaces:
  - `weekTitle` trả về "Tuần này · …", "Tuần trước · …" hoặc chỉ `weekLabel`.
  - `weekSummary` trả về "N buổi · N hiệp · formatKg".
- `HistoryTab`:
  - Gọi `usePages(key("history"), "/training/history", { limit: 100 })`.
  - Nhóm theo tuần. Khi `hasNextPage` và có hơn một ngăn, bỏ ngăn cuối cùng ra.
  - Vẽ các ngăn theo cấu trúc DOM ở trên, dùng icon `ChevronRight` với `aria-hidden`.
  - Khi chưa có buổi nào, `EmptyState` vẫn nằm trong `Card`.
- CSS:
  - `.weeks`: lưới, khoảng cách 14px.
  - `.week`: nền `var(--surface)`, bo góc 24px, đệm hai bên 22px.
  - `summary`: flex, tự xuống dòng, cao tối thiểu 56px, chữ `var(--ink)`, bỏ dấu tam giác mặc định. Phần tóm tắt đẩy sang phải.
  - Icon xoay 90° khi ngăn mở.

- [ ] **Step 5: Chạy lại**

Run: `npm test -w @mam-chung/web` rồi `cd apps/web && npx tsc --noEmit && npx eslint src`
Expected: tất cả đạt, exit 0.

- [ ] **Step 6: Commit**

```bash
git add -A -- apps/web && git commit -m "feat(web): group the workout history by week"
```

### Task 3: Công tắc hiệu ứng

**Files:**

- Modify: `apps/web/src/lib/motion.ts`, `apps/web/src/main.tsx`, `apps/web/src/styles/app.css`, `apps/web/src/features/settings/SettingsPage.tsx`
- Test: `apps/web/src/test/lib.test.ts`, `apps/web/src/test/app.test.tsx`

**Interfaces:**

- Produces:
  - `motionOn(): boolean`.
  - `setMotion(on: boolean): void`: ghi `localStorage` và cập nhật `data-motion`.
  - `applyMotion(): void`: gắn `data-motion` khi web mở.
  - `isCalm()`: đúng khi không có `matchMedia` (lúc chạy test, hoặc trình duyệt quá cũ) hoặc khi công tắc tắt. Hàm này không còn đọc `prefers-reduced-motion`.

- [ ] **Step 1: Viết test hỏng**

Thêm vào `lib.test.ts`:

```ts
describe("công tắc hiệu ứng", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });
  it("theo công tắc của web, không theo cài đặt Windows", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(isCalm()).toBe(false);
    setMotion(false);
    expect(isCalm()).toBe(true);
    expect(document.documentElement.dataset.motion).toBe("off");
    expect(localStorage.getItem("mam-chung-motion")).toBe("off");
    setMotion(true);
    expect(isCalm()).toBe(false);
    expect(document.documentElement.dataset.motion).toBe("on");
    expect(localStorage.getItem("mam-chung-motion")).toBeNull();
  });
  it("mở web thì gắn trạng thái công tắc lên trang", () => {
    localStorage.setItem("mam-chung-motion", "off");
    applyMotion();
    expect(document.documentElement.dataset.motion).toBe("off");
  });
});
```

Thêm vào `app.test.tsx`:

```tsx
it("cài đặt tắt rồi bật lại hiệu ứng chuyển động", async () => {
  localStorage.removeItem("mam-chung-motion");
  vi.mocked(apiClient.get).mockImplementation((url: string) =>
    url === "/users/me" ? Promise.resolve({ data: profile }) : fakeGet(url),
  );
  renderApp("/settings", true);
  const box = await screen.findByRole("checkbox", {
    name: "Hiệu ứng chuyển động",
  });
  expect(box).toBeChecked();
  await userEvent.click(box);
  expect(box).not.toBeChecked();
  expect(document.documentElement.dataset.motion).toBe("off");
  await userEvent.click(box);
  expect(box).toBeChecked();
  expect(document.documentElement.dataset.motion).toBe("on");
});
```

- [ ] **Step 2: Chạy, thấy hỏng**

Run: `npm test -w @mam-chung/web -- lib app -t "hiệu ứng"`
Expected: FAIL, vì chưa có `setMotion` và chưa có công tắc.

- [ ] **Step 3: Làm**

- Viết các hàm trong Interfaces vào `motion.ts`.
- `main.tsx` gọi `applyMotion()` trước khi render.
- Trong `app.css`, thay khối `@media (prefers-reduced-motion: reduce)` bằng quy tắc `[data-motion="off"] *, ::before, ::after { animation: none !important; transition: none !important; }`.
- `SettingsPage`: thêm `Card` "Hiệu ứng" ngay sau "Thông tin của bạn".
  - Checkbox `label.check` có tên "Hiệu ứng chuyển động".
  - Ghi chú `muted`: "Chữ, nút và biểu đồ chạy vào khi mở trang. Tắt nếu bạn muốn web đứng yên."

- [ ] **Step 4: Chạy lại**

Run: `npm test -w @mam-chung/web` rồi `cd apps/web && npx tsc --noEmit && npx eslint src`
Expected: tất cả đạt, exit 0.

- [ ] **Step 5: Commit**

```bash
git add -A -- apps/web && git commit -m "feat(web): add a motion switch that does not follow Windows"
```

### Task 4: Hiệu ứng chuyển trang

**Files:**

- Modify: `apps/web/src/lib/motion.ts`, `apps/web/src/app/App.tsx`, `apps/web/src/components/ui/index.tsx`, `apps/web/src/features/training/HistoryTab.tsx`, `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/motion.test.tsx` (mới), `apps/web/src/test/app.test.tsx`, `apps/web/src/test/features.test.tsx`

**Interfaces:**

- Consumes: `isCalm()` (Task 3); các ngăn `.week` (Task 2).
- Produces:
  - `leave(update: () => void, scope: "page" | "tab" = "page"): void`.
    - Khi công tắc tắt: gọi `update()` ngay.
    - Khi công tắc bật: đặt `main.dataset.leaving = scope`. Sau 150 ms gọi `flushSync(update)` rồi bỏ dấu.
    - Nếu `leave` được gọi lại trong lúc chờ, lần chờ trước bị hủy.
  - `useEntrance<T extends HTMLElement>(): RefObject<T>`: đặt trên `<main>`.
  - `slideIn(elements: Iterable<Element>): void`: cho các phần tử chạy vào lần lượt, dùng khi người dùng mở một ngăn tuần.
- Cách `useEntrance` phân loại phần tử (người làm không tự chọn lại):
  - **Lớp vỏ** (không chạy, xét tiếp các con): `.page, .page-header, .actions, .rows, .stats, .quick, .columns, .weeks`.
  - **Hộp** (rõ dần trong 400 ms, rồi xét tiếp các con): `.card, .hero, .week[open]`.
  - **Mục:** mọi phần tử khác. Mục trượt từ bên trái 32 px và rõ dần trong 600 ms (dùng thuộc tính `translate`, không dùng `transform`). Không xét các con của mục.
  - Khi chạy lần đầu, hook quét các con của `<main>`.
  - Một phần tử được thêm sau đó chỉ được xét khi mọi tổ tiên của nó, tính tới `<main>`, đều là lớp vỏ hoặc hộp.
- Cách tính lượt:
  - Một lượt mới bắt đầu khi đã quá 700 ms kể từ đầu lượt trước.
  - Độ trễ = `min(thứ tự trong lượt, 10) × 60 ms` trừ đi thời gian đã trôi từ đầu lượt, không nhỏ hơn 0.
  - Mọi phần tử trong cùng một lần quét dùng chung một mốc `performance.now()`.
  - Hook không làm gì khi `isCalm()` đúng hoặc khi trình duyệt không có `Element.prototype.animate`.
- Nối vào giao diện:
  - `NavLink` trong `Layout` gọi `leave(() => navigate(to))`. Bỏ qua khi `to` đúng là trang đang mở, khi bấm nút chuột khác nút trái, hoặc khi giữ phím Ctrl, Meta, Shift hay Alt.
  - `Tabs` gọi `leave(() => onChange(key), "tab")`, trừ khi `key === value`.
  - Trong `HistoryTab`, khi bấm vào `summary` của một ngăn đang gập, khung hình sau sẽ gọi `slideIn` cho các `.rows > li` của ngăn đó.
- CSS:
  - Bỏ `animation` của `.page > *` và `.rows > li`, cùng các quy tắc `nth-child` đặt độ trễ cho chúng.
  - Thêm quy tắc `main[data-leaving="page"] .page, main[data-leaving="tab"] .tabs ~ * { opacity: 0; translate: 24px 0; transition: opacity 0.15s ease-in, translate 0.15s ease-in; }`.

- [ ] **Step 1: Viết test hỏng**

Tạo `motion.test.tsx`:

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tabs } from "../components/ui";
import { leave, setMotion, useEntrance } from "../lib/motion";

const calls: { el: Element; frames: Keyframe[]; delay: number }[] = [];
beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  // jsdom has no Web Animations.
  Element.prototype.animate = function (
    this: Element,
    frames: Keyframe[],
    options?: number | KeyframeAnimationOptions,
  ) {
    const delay = typeof options === "object" ? Number(options.delay) : 0;
    calls.push({ el: this, frames, delay });
    return {} as Animation;
  } as typeof Element.prototype.animate;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const seen = () =>
  calls.map(
    (c) =>
      `${"translate" in c.frames[0] ? "slide" : "fade"} ${c.el.getAttribute("data-n")} ${c.delay}`,
  );
function Main({ children }: { children: ReactNode }) {
  const ref = useEntrance<HTMLElement>();
  return <main ref={ref}>{children}</main>;
}

describe("trang mới chạy vào", () => {
  it("lần lượt theo thứ tự trên trang, thẻ chỉ rõ dần", () => {
    render(
      <Main>
        <div className="page">
          <header className="page-header">
            <h1 data-n="h1">Tập luyện</h1>
            <div className="actions">
              <button data-n="b1">Ghi</button>
              <button data-n="b2">Bài tập</button>
            </div>
          </header>
          <section className="card" data-n="card">
            <h2 data-n="h2">Tuần</h2>
            <ul className="rows">
              <li data-n="r1">a</li>
              <li data-n="r2">b</li>
            </ul>
          </section>
        </div>
      </Main>,
    );
    expect(seen()).toEqual([
      "slide h1 0",
      "slide b1 60",
      "slide b2 120",
      "fade card 180",
      "slide h2 240",
      "slide r1 300",
      "slide r2 360",
    ]);
  });
  it("chỉ 10 mục đầu cách nhau, phần còn lại chạy cùng lúc", () => {
    render(
      <Main>
        <ul className="rows">
          {Array.from({ length: 13 }, (_, i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Main>,
    );
    expect(calls.map((c) => c.delay)).toEqual([
      0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 600, 600,
    ]);
  });
  it("ngăn đang gập chạy như một mục, dòng bên trong không chiếm lượt", () => {
    render(
      <Main>
        <div className="weeks">
          <details className="week" data-n="w1" open>
            <summary data-n="s1">Tuần này</summary>
            <ul className="rows">
              <li data-n="r1">a</li>
            </ul>
          </details>
          <details className="week" data-n="w2">
            <summary>Tuần trước</summary>
            <ul className="rows">
              <li>b</li>
            </ul>
          </details>
        </div>
      </Main>,
    );
    expect(seen()).toEqual([
      "fade w1 0",
      "slide s1 60",
      "slide r1 120",
      "slide w2 180",
    ]);
  });
  it("nội dung tải sau vẫn chạy vào, phần thêm bên trong một mục thì không", async () => {
    const { container } = render(
      <Main>
        <ul className="rows">
          <li>a</li>
        </ul>
      </Main>,
    );
    calls.length = 0;
    const later = performance.now() + 5000;
    vi.spyOn(performance, "now").mockReturnValue(later);
    const rows = container.querySelector(".rows")!;
    const row = document.createElement("li");
    row.dataset.n = "r2";
    rows.append(row);
    rows.firstElementChild!.append(document.createElement("span"));
    await waitFor(() => expect(seen()).toEqual(["slide r2 0"]));
  });
  it("tắt công tắc thì không chạy gì", () => {
    setMotion(false);
    render(
      <Main>
        <ul className="rows">
          <li>a</li>
        </ul>
      </Main>,
    );
    expect(calls).toEqual([]);
  });
});

describe("rời trang", () => {
  it("mờ nội dung cũ trước, 150 ms sau mới đổi", () => {
    vi.useFakeTimers();
    render(<Main>{null}</Main>);
    const update = vi.fn();
    leave(update, "tab");
    const main = document.querySelector("main")!;
    expect(main.dataset.leaving).toBe("tab");
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(update).toHaveBeenCalledOnce();
    expect(main.dataset.leaving).toBeUndefined();
  });
  it("tắt công tắc thì đổi ngay", () => {
    setMotion(false);
    render(<Main>{null}</Main>);
    const update = vi.fn();
    leave(update);
    expect(update).toHaveBeenCalledOnce();
    expect(document.querySelector("main")!.dataset.leaving).toBeUndefined();
  });
  it("bấm lại tab đang mở thì không mờ đi", async () => {
    const change = vi.fn();
    render(
      <Main>
        <Tabs
          label="Phần"
          items={[
            ["a", "A"],
            ["b", "B"],
          ]}
          value="a"
          onChange={change}
        />
      </Main>,
    );
    await userEvent.click(screen.getByRole("tab", { name: "A" }));
    expect(document.querySelector("main")!.dataset.leaving).toBeUndefined();
    expect(change).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: "B" }));
    expect(document.querySelector("main")!.dataset.leaving).toBe("tab");
    await waitFor(() => expect(change).toHaveBeenCalledWith("b"));
  });
});
```

Thêm vào `app.test.tsx`. Bật hiệu ứng bằng cách stub `matchMedia` và cài `Element.prototype.animate` thành hàm rỗng `vi.fn()`; cả hai được gỡ trong `afterEach`.

```tsx
it("chuyển trang qua menu thì mờ trang cũ, bấm lại trang đang mở thì không", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Element.prototype.animate = vi.fn() as typeof Element.prototype.animate;
  renderApp("/fitness", true);
  await screen.findByRole("heading", { name: "Tập luyện" });
  const main = document.querySelector("main")!;
  await userEvent.click(screen.getByRole("link", { name: "Tập luyện" }));
  expect(main.dataset.leaving).toBeUndefined();
  await userEvent.click(screen.getByRole("link", { name: /Việc/ }));
  expect(main.dataset.leaving).toBe("page");
  expect(
    await screen.findByRole("heading", { name: "Việc cần làm" }),
  ).toBeInTheDocument();
  expect(main.dataset.leaving).toBeUndefined();
});
```

Thêm vào `features.test.tsx`, cùng cách bật hiệu ứng như trên:

```tsx
it("mở ngăn tuần cũ thì các dòng của ngăn đó chạy vào", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const animate = vi.fn();
  Element.prototype.animate = animate as typeof Element.prototype.animate;
  history([lift("a", today, 40), lift("b", shiftDay(today, -7), 50)], 2);
  open("/fitness");
  await click(await screen.findByRole("tab", { name: "Lịch sử" }));
  const lastWeek = (await screen.findByText(/^Tuần trước/)).closest("details")!;
  animate.mockClear();
  await click(within(lastWeek).getByText(/^Tuần trước/));
  await waitFor(() =>
    expect(animate.mock.contexts).toContain(
      lastWeek.querySelector(".rows > li"),
    ),
  );
});
```

- [ ] **Step 2: Chạy, thấy hỏng**

Run: `npm test -w @mam-chung/web -- motion app features -t "chạy vào|rời trang|menu|ngăn tuần cũ"`
Expected: FAIL, vì chưa có `useEntrance`, `leave` và `slideIn`.

- [ ] **Step 3: Làm**

Làm theo phần Interfaces: thêm các hàm vào `motion.ts`, nối `Layout`, `Tabs` và `HistoryTab`, rồi sửa CSS.

- [ ] **Step 4: Chạy lại**

Run: `npm test -w @mam-chung/web` rồi `cd apps/web && npx tsc --noEmit && npx eslint src`
Expected: tất cả đạt, exit 0.

- [ ] **Step 5: Commit**

```bash
git add -A -- apps/web && git commit -m "feat(web): slide each page in from the left"
```

### Task 5: Xem trên bản demo

**Files:** không sửa tệp. Nếu phát hiện lỗi, sửa theo cách làm test trước.

- [ ] **Step 1: Kiểm tra bản demo**

Mở `http://127.0.0.1:5190` (bản demo dữ liệu giả) ở hai cỡ, 1000×900 và 375×812. Kiểm tra:

- **Lịch sử:** có các ngăn tuần, mở và gập được, không có buổi chạy nào.
- **Không tràn ngang:** `document.documentElement.scrollWidth - innerWidth <= 0` trên Tổng quan, Chi tiêu, Tập luyện (cả 4 tab), Việc cần làm và Cài đặt.
- **Hiệu ứng khi chuyển trang và tab:**
  - Ngay sau khi bấm, `main.dataset.leaving` có giá trị, rồi mất đi.
  - Chụp màn hình ngay lúc đó thấy các mục đang chạy vào.
  - `document.getAnimations().length > 0`.
- **Công tắc tắt:** chuyển trang xong thì `document.getAnimations().length === 0`. Sau đó bật lại công tắc.
- **Lỗi console:** `read_console_messages` với `onlyErrors` không có lỗi nào.

Expected: không tràn ngang, không có lỗi trong console.

- [ ] **Step 2: Kiểm tra web thật**

Mở `http://127.0.0.1:5180` (web thật, tự nạp lại code mới). Lịch sử phải hiện ngăn "Tuần này" chứa buổi tập đã ghi. Xong thì trả viewport về desktop.

## Kiểm tra cuối

- `npm run lint` → exit 0
- `npm run format:check` → exit 0
- `npm test -w @mam-chung/web` → tất cả đạt
- `npm run build` → exit 0
- `npm run check:pwa` → exit 0
