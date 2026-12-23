# Buổi tập theo lịch, "Đã sửa" và phân tích tập tạ: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buổi tập nhớ nó thuộc ngày nào của lịch, buổi đã sửa có dấu, và Tiến bộ có 1RM ước tính, số hiệp và khối lượng mỗi tuần.

**Architecture:** Backend thêm trường vào buổi tập và buổi chạy, hai API đọc mới, và trường mới trong API tiến bộ sức mạnh. Mọi thay đổi chỉ thêm, không đổi nghĩa trường cũ. Web đọc các trường đó ở Lịch sử, form, Lịch tập và Tiến bộ.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest + Supertest + mongodb-memory-server; React 18, TanStack Query 5, Recharts 2, Vitest.

**Spec:** `docs/archive/superpowers/specs/2026-12-22-buoi-tap-theo-lich-da-sua-phan-tich-design.md`

## Global Constraints

- Chữ trên web bằng tiếng Việt, câu thường, lời đơn giản.
- Không đụng `.env`. Dữ liệu thật chỉ đổi qua API của app đang chạy, và phải sao lưu `.local/data` trước. Không xóa bản sao lưu cũ.
- Chỉ commit trên máy, không push. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. `.claude/` không vào commit.
- Chạy lint từ thư mục gốc: `npm run lint`, `npm run format:check`, `npm run build`, `npm run check:pwa` (mỗi gói JS < 500 KB).
- Trường cũ giữ nguyên nghĩa: `points[].weight/reps` và `record` của `/progress/strength` vẫn là hiệp nặng nhất.
- Mongo: buổi tập có `planWeek`, `planDay` (Number, mặc định `null`), `editedAt` (Date, mặc định `null`); buổi chạy có `editedAt`.
- Màu biểu đồ lấy từ `chartColors`; màu mới phải qua `validate_palette.js` trên nền `#2a1f5e`.

## Review Focus

1. Buổi tập cũ trong Mongo không có `planWeek`, `planDay`, `editedAt`: phải đọc ra `plan: null`, `editedAt: null`; chỉ gắn nhãn thì không thành "Đã sửa". Test ở Task 1 tạo buổi thẳng bằng model.
2. Lưu lại đúng số liệu cũ, chỉ khác khoảng trắng ở ghi chú: không tính là sửa. Test ở Task 1.
3. Ranh giới tuần theo giờ Việt Nam: buổi Chủ nhật 20/12 và Thứ 2 21/12 thuộc hai tuần. Test ở Task 2.
4. Bài không tạ (0 kg): `e1rm` là 0, `bestE1rm` là `null`, khối lượng 0 nhưng vẫn đếm hiệp. Test ở Task 2.
5. Khoảng "Tất cả" khi chưa có buổi nào: `weeks` chỉ có tuần hiện tại với số 0; web hiện chữ "Chưa có buổi tập tạ" thay vì biểu đồ trống. Test ở Task 2 và Task 4.

---

### Task 1: Backend: nhãn lịch, "Đã sửa", danh sách buổi theo lịch

**Files:**

- Modify: `apps/api/src/modules/training/{models,schemas,types,workout.presenter,workout.repository,workout.service,history.repository,run.repository,run.service,controller,routes,openapi}.ts`
- Modify: `docs/API.md`
- Test: `apps/api/src/modules/training/tests/workouts.test.ts`, `tests/runs-body-weight.test.ts`

**Interfaces:**

- Produces: `type PlanSlot = { week: number; day: number }`; `Workout.plan: PlanSlot | null`; `Workout.editedAt: string | null` (ISO); `Run.editedAt: string | null`.
- Produces: input `plan` (tùy chọn, mặc định `null`) cho `POST` và `PUT /training/workouts`.
- Produces: `GET /api/training/plan-log` → `{ items: { workoutId: string; date: string; week: number; day: number }[] }`, cũ nhất trước, bỏ buổi đã xóa và buổi không nhãn.
- Produces: `WorkoutRepository.replace` nhận thêm `plan` và `editedAt?: Date` (chỉ ghi khi có); `RunRepository.update` nhận thêm `editedAt?: Date`.

- [ ] **Step 1: Viết test thất bại** (`workouts.test.ts`): `"keeps the programme slot, marks only real edits, and lists programme sessions"`
  - Tạo buổi với `plan: { week: 1, day: 1 }` → `201`, `body.plan` bằng `{ week: 1, day: 1 }`, `body.editedAt` là `null`.
  - `PUT` cùng số liệu, ghi chú thêm khoảng trắng hai đầu, `plan: { week: 2, day: 1 }` → `body.plan.week` là 2, `body.editedAt` là `null`.
  - `PUT` đổi số lần một hiệp → `body.editedAt` bằng `fixedNow.toISOString()`.
  - `plan: { week: 6, day: 1 }` và `plan: { week: 1, day: 0 }` → `400`.
  - Buổi tạo thẳng bằng `TrainingSession.create` không có trường mới → `GET /workouts/:id` trả `plan: null`, `editedAt: null`.
  - `GET /api/training/plan-log` trả đúng các buổi có nhãn, cũ nhất trước; buổi đã xóa không có.
  - `runs-body-weight.test.ts`: `"marks a run as edited only when its numbers change"`: `PUT` cùng số → `editedAt: null`; đổi quãng đường → `editedAt` bằng giờ của clock.
- [ ] **Step 2: Chạy test, phải thất bại**: `npm test -w @mam-chung/api -- workouts runs-body-weight`.
- [ ] **Step 3: Làm cho test qua.** So sánh trong `WorkoutService.update` dùng `formatStoredWorkout(existing)` với input (ngày, số phút, ghi chú, thứ tự bài, từng hiệp kg và số lần). Thêm route `plan-log` trước `/training/workouts/:id`. Cập nhật OpenAPI và `docs/API.md` mục tập luyện.
- [ ] **Step 4: Chạy lại, phải qua cùng toàn bộ test API.**
- [ ] **Step 5: Chưa commit; gộp commit ở Task 5.**

### Task 2: Backend: 1RM ước tính và phân tích theo tuần

**Files:**

- Modify: `apps/api/src/modules/training/{progress.service,progress.repository,schemas,types,controller,routes,openapi}.ts`, `docs/API.md`
- Test: `apps/api/src/modules/training/tests/history-progress.test.ts`

**Interfaces:**

- Produces: `StrengthProgress.points: (StrengthPoint & { e1rm: number })[]`; `StrengthProgress.bestE1rm: (StrengthPoint & { e1rm: number }) | null`.
- Produces: `epley(weight, reps) = reps === 1 ? weight : weight × (1 + reps / 30)`, làm tròn 0,1; dùng chung trong service.
- Produces: `GET /api/training/progress/weekly?range=30d|90d|1y|all` (mặc định `90d`) → `{ weeks: { week: string; sessions: number; sets: number; volume: number; groups: { group: string; sets: number; volume: number }[] }[] }`; `week` là Thứ 2 của tuần, tuần cũ nhất trước, đủ mọi tuần từ tuần của ngày đầu khoảng (hoặc buổi đầu tiên nếu `all`) đến tuần này; `groups` chỉ gồm nhóm có hiệp, nhiều hiệp nhất trước.
- Produces: `ProgressRepository.listSetsInRange(userId, from, to, session) → { date, sessionId, muscleGroup, weight, reps }[]`, chỉ hiệp `done` khác `false` và không phải khởi động.

- [ ] **Step 1: Viết test thất bại**:
  - Mở rộng test sức mạnh hiện có: điểm ngày 2026-12-05 (60×6, 60×8) có `e1rm` 76; `bestE1rm` là 60×8 = 76 dù `record` vẫn là 65×2; bài kéo xà 0 kg có `e1rm` 0 và `bestE1rm` `null`.
  - `"adds up sets and volume per muscle group by week"`: buổi Chủ nhật 2026-12-20 (ngực 2 hiệp 50×10) và Thứ 2 2026-12-21 (ngực 1 hiệp 50×10, kéo xà 3 hiệp 0×8) → tuần `2026-12-14`: `sets` 2, `volume` 1000; tuần `2026-12-21`: `sessions` 1, `sets` 4, `volume` 500, `groups` `[{ group: "Lưng", sets: 3, volume: 0 }, { group: "Ngực", sets: 1, volume: 500 }]`; hiệp khởi động và buổi đã xóa không tính; `range=30d` cho 5 tuần từ `2026-11-16`.
  - `range=all` khi chưa có buổi → một tuần `2026-12-21` toàn số 0.
- [ ] **Step 2: Chạy test, phải thất bại.**
- [ ] **Step 3: Làm cho test qua**, cập nhật OpenAPI và `docs/API.md`.
- [ ] **Step 4: Chạy lại toàn bộ test API, phải qua.**

### Task 3: Web: Lịch sử, form và Lịch tập

**Files:**

- Modify: `apps/web/src/features/training/{types,plan,api,HistoryTab,WorkoutForm,PlanTab}.ts(x)`, `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/fakeApi.ts`, `apps/web/src/test/features.test.tsx`

**Interfaces:**

- Consumes: Task 1.
- Produces: `planLabel(plan: PlanSlot) → "Tuần 1 · Thứ 2: Chân"` trong `plan.ts`; `editedLabel(iso, timeZone, today) → "Đã sửa 14:05"` hoặc `"Đã sửa 21/12/2026"` trong `api.ts`.

- [ ] **Step 1: Viết test thất bại**:
  - Lịch sử hiện `Tuần 1 · Thứ 2: Chân` và `Đã sửa` cho buổi mẫu có `plan` và `editedAt`.
  - Điền cả buổi Thứ 2 rồi lưu → `POST` có `plan: { week: 1, day: 1 }`; ghi bài lẻ → `plan: null`.
  - Sửa buổi, chọn "Không theo lịch" ở ô "Buổi trong lịch tập" → `PUT` có `plan: null`.
  - Lịch tập: chọn ngày T2 (đã ghi) → hiện `Đã ghi 01/12/2026`.
- [ ] **Step 2: Chạy test web, phải thất bại**: `npm test -w @mam-chung/web`.
- [ ] **Step 3: Làm cho test qua.** Nhãn ngày trong Lịch tập thêm dấu ✓ cho ngày đã ghi của tuần đang xem; thẻ tuần thêm "Đã ghi n/5 buổi".
- [ ] **Step 4: Chạy lại, phải qua.**

### Task 4: Web: biểu đồ Tiến bộ mới

**Files:**

- Modify: `apps/web/src/features/training/{ProgressTab,types}.ts(x)`, `apps/web/src/styles/app.css`
- Create: `apps/web/src/features/training/WeeklyCards.tsx`
- Test: `apps/web/src/test/fakeApi.ts`, `apps/web/src/test/features.test.tsx`

**Interfaces:**

- Consumes: Task 2, `TrendChart`, `DataTable`, `chartColors`, `useTraining`, `/training/body-weight`.

- [ ] **Step 1: Viết test thất bại**: Tiến bộ hiện `1RM ước tính`, kỷ lục 1RM từ `bestE1rm`, hiệp nặng nhất cũ (`50 kg × 3`); thẻ số hiệp hiện dòng `Ngực` với `12 hiệp` và chữ `Trong khoảng khuyên`; bấm `Tuần trước` đổi sang tuần trước.
- [ ] **Step 2: Chạy, phải thất bại.**
- [ ] **Step 3: Làm cho test qua.** Thẻ "Số hiệp mỗi nhóm cơ": thanh trên thang 0–25 hiệp, dải 10–20 tô nhạt, sáu nhóm chính luôn có dòng. Thẻ "Khối lượng mỗi tuần": cột một màu, tuần này, tuần trước, phần trăm, bảng số liệu.
- [ ] **Step 4: Chạy lại, phải qua.**

### Task 5: Kiểm tra toàn bộ và commit

- [ ] Chạy song song: `npm run lint`, `npm run format:check`, `npm run build`, `npm run check:pwa`, test web, test API. Tất cả phải qua.
- [ ] Mở bản thử 5190 (DB tạm), tạo dữ liệu giả có nhãn lịch và một buổi đã sửa; chụp Lịch sử, Lịch tập, Tiến bộ ở 1000 px và 375 px; không có cuộn ngang, không lỗi console.
- [ ] Commit: `git add -- docs apps` rồi `git commit`.

### Task 6: Dữ liệu thật

- [ ] Dừng app thật, kiểm tra cổng 27118 và 4000 đã trống, chép `.local/data` sang `.local/backup-truoc-nhan-lich-2026-12-22`, so số tệp và dung lượng.
- [ ] Mở lại app thật, gửi `PUT` buổi ngày 22/12 với đúng số liệu cũ và `plan: { week: 1, day: 1 }`; kiểm tra `editedAt` vẫn `null` và Lịch sử hiện `Tuần 1 · Thứ 2: Chân`.
