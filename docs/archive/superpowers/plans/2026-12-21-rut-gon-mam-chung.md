# Rút gọn Mầm Chung — Kế hoạch thực hiện

> **Cho AI thực hiện:** chỉ làm phiếu được giao cho mình (A hoặc B). Đọc theo thứ tự: mục 1–4, phiếu của mình, rồi [bản thiết kế](../specs/2026-12-21-rut-gon-mam-chung-design.md). Làm từng việc theo ô `- [ ]`: viết test trước, chạy thấy test hỏng, viết code, chạy thấy test đạt, commit.

**Mục tiêu:** Web một người dùng gồm sổ chi tiêu (có tiết kiệm và báo cáo), tập luyện (tạ và chạy bộ) và việc cần làm.

**Kiến trúc:** Dựng module backend mới cạnh module cũ, dùng chung collection cũ. Giao diện chuyển sang API mới. Sau đó gỡ toàn bộ module cũ.

**Công nghệ:** Node 24, Express 4, TypeScript, Mongoose 8, Zod 3, Jest/Supertest; React 18, Vite, TanStack Query, Recharts. Không thêm thư viện.

## 1. Ai làm gì

|                                   | Giai đoạn 1                                                 | Giai đoạn 2                                                |
| --------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| **AI A** (đề xuất: ChatGPT/Codex) | `ledger`, `savings`, `reports`                              | Gỡ backend cũ, đăng ký qua biến môi trường                 |
| **AI B** (đề xuất: Antigravity)   | `training`, `todos`                                         | Test luồng, dữ liệu demo, tài liệu, cấu hình triển khai    |
| **Claude**                        | Nền chung, toàn bộ frontend, review và sửa A1/B1, gộp nhánh | Hoàn thiện giao diện, review và sửa A2/B2, kiểm tra cả web |

```
Bước 0 (Claude) ─► A1 ──┐
                 ├► B1 ──┼─► Review + sửa + gộp ─► A2 ──┐
                 └► Web ─┘                        ├► B2 ─┼─► Review cuối
                                                  └► Web ┘
```

Giai đoạn 2 chỉ bắt đầu khi giai đoạn 1 đã gộp vào `simplify/main`.

| Người  | Thư mục          | Nhánh giai đoạn 1 | Nhánh giai đoạn 2 |
| ------ | ---------------- | ----------------- | ----------------- |
| A      | `E:\mam-chung-a` | `simplify/a1`     | `simplify/a2`     |
| B      | `E:\mam-chung-b` | `simplify/b1`     | `simplify/b2`     |
| Claude | `E:\mam-chung`   | `simplify/web1`   | `simplify/web2`   |

## 2. Luật chung

- Chỉ sửa file nằm trong phiếu của mình. Cần sửa file khác thì dừng và ghi vào báo cáo, không tự sửa.
- Không sửa `apps/web`. Không đổi hợp đồng API ở mục 4.
- Không push, không merge, không đổi nhánh, không sửa lịch sử Git. Chỉ commit trên nhánh của mình.
- Không chạm `.local`, `.env`, cơ sở dữ liệu thật. Test chỉ dùng `MongoMemoryReplSet`. Không chạy `npm run dev` hoặc `seed:demo:local`.
- Hai file cũ `admin/tests/last-admin.test.ts` và `shared/tests/shared.test.ts` sai định dạng sẵn từ trước; bỏ qua, không sửa.
- Không thêm thư viện, không tắt luật lint, không hạ ngưỡng coverage 80%, không bỏ qua test hỏng.
- Không để `TODO`, code giả hay hàm không ai dùng.
- Thông báo lỗi tiếng Việt; tên biến, hàm và commit tiếng Anh.
- Tiền là số nguyên VND; cộng trừ bằng `addMoney`/`sumMoney`. Ngày gửi/nhận là `YYYY-MM-DD` theo múi giờ của tài khoản.
- `userId` luôn lấy từ `req.user.id`. Tài nguyên của người khác trả **404**, giống như không tồn tại.
- Mỗi thao tác ghi chạy trong một transaction và gọi `users.lock(userId, session)` đầu tiên.
- Schema Zod dùng `.strict()`. Service tự parse dữ liệu thô `unknown`, controller không chứa nghiệp vụ.

### Cấu trúc bắt buộc của một module

```
modules/<tên>/
  models.ts          schema Mongoose, tên model mới nhưng đúng tên collection cũ
  schemas.ts         Zod
  types.ts           DTO và interface (port) mà service cần
  <x>.repository.ts  class Mongo<X>Repository implements <X>Repository
  <x>.service.ts     class <X>Service, nhận phụ thuộc qua constructor
  controller.ts      class, đọc request và trả response
  routes.ts          nhận controller, gắn auth và đường dẫn
  openapi.ts         mô tả API
  index.ts           nơi duy nhất new repository/service/controller; export create<Tên>Router()
  tests/
```

- Service không import Mongoose model, `express`, `systemClock` hay class `Mongo*`.
- Module mới không import module nghiệp vụ khác, cũ hay mới. Ngoại lệ: `reports` import interface `LedgerReader` từ `ledger/types.ts`; `reports/index.ts` nối bản thật từ `ledger/index.ts`.
- Khai báo model bằng tên mới và tham số collection thứ ba, ví dụ `model("LedgerEntry", schema, "transactions")`, để không trùng model cũ.
- Giữ nguyên định nghĩa index của collection cũ.
- Không tạo `BaseService`, `BaseRepository`, container DI hay interface không có người dùng.

## 3. Nền chung (Claude làm ở Bước 0)

```ts
// core/clock.ts
export interface Clock { now(): Date }
export const systemClock: Clock;
// core/transactions.ts
export interface TransactionRunner {
  run<T>(work: (session: ClientSession) => Promise<T>): Promise<T>;
}
export const mongoTransactions: TransactionRunner;
// core/users.ts  (không tìm thấy tài khoản: AppError 404 NOT_FOUND)
export type UserContext = { id: string; name: string; timezone: string };
export interface UserAccess {
  read(userId: string, session: ClientSession): Promise<UserContext>;
  lock(userId: string, session: ClientSession): Promise<UserContext>;
}
export const mongoUserAccess: UserAccess;
// core/schemas.ts (Zod)
objectId, day, month /* YYYY-MM */, money /* nguyên > 0 */, revision, pagination /* page=1, limit=20, tối đa 100 */
// utils/calendar.ts
calendarDate(year, month, day): Date
todayInZone(now: Date, zone: string): string
dayInZone(date: Date, zone: string): string
shiftDay(day: string, days: number): string
shiftMonth(month: string, months: number): string
monthRange(month: string, zone: string): { start: Date; end: Date } // [start, end)
```

Các đường dẫn trên tính từ `apps/api/src`. Dùng lại sẵn có: `utils/money.ts`, `utils/dates.ts`, `utils/AppError.ts`, `utils/asyncHandler.ts`, `middlewares/auth.ts`.

- [ ] Tạo `simplify/main` từ `codex/deploy-render-free`, commit tài liệu này.
- [ ] Viết `core/*`, `utils/calendar.ts` và test: đầu/cuối tháng ở `Asia/Ho_Chi_Minh`, tháng 2 năm nhuận, qua năm mới.
- [ ] Thêm `src/modules/*/*.service.ts` vào `collectCoverageFrom` của Jest.
- [ ] `npm run lint` và `npm test` đạt; tạo hai worktree A và B rồi chạy `npm ci` ở mỗi nơi.

## 4. Hợp đồng API

Mọi đường dẫn có tiền tố `/api` và cần đăng nhập. Tạo mới trả 201, xóa trả 204, còn lại 200. Lỗi dùng dạng hiện có `{ error: { code, message, details } }`. `Page<T> = { items: T[]; total: number; page: number; limit: number }`. Thiếu trường tùy chọn khi sửa nghĩa là giữ nguyên.

### 4.1 Ledger (A)

```ts
type EntryType = "income" | "expense";
type Category = {
  id: string;
  name: string;
  type: EntryType;
  icon: string;
  isSystem: boolean;
};
type Entry = {
  id: string;
  type: EntryType;
  amount: number;
  date: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  note: string;
};
type LedgerSummary = {
  month: string;
  income: number;
  expense: number;
  net: number;
  byCategory: {
    categoryId: string;
    name: string;
    icon: string;
    type: EntryType;
    amount: number;
  }[];
};
```

| API                             | Vào                                                            | Ra                                               |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------ |
| `GET /ledger/categories`        | –                                                              | `{ items: Category[] }`                          |
| `POST /ledger/categories`       | `name` 1–60, `type`, `icon?`                                   | `Category`                                       |
| `PATCH /ledger/categories/:id`  | `name?`, `icon?`                                               | `Category`                                       |
| `DELETE /ledger/categories/:id` | `replacementId?`                                               | –                                                |
| `GET /ledger/entries`           | `month?`, `type?`, `categoryId?`, `search?`, `page?`, `limit?` | `Page<Entry>`, mới nhất trước                    |
| `POST /ledger/entries`          | `type`, `amount`, `categoryId`, `date`, `note?` ≤1200          | `Entry`                                          |
| `PATCH /ledger/entries/:id`     | các trường trên, đều tùy chọn                                  | `Entry`                                          |
| `DELETE /ledger/entries/:id`    | –                                                              | –                                                |
| `GET /ledger/summary`           | `month?` (mặc định tháng này)                                  | `LedgerSummary`, `byCategory` giảm dần theo tiền |

Quy tắc:

- **Ví ẩn:** thêm trường `systemKey` vào model ví. Khoản mới gắn vào ví `systemKey: "ledger"` của người dùng, tạo khi chưa có với `name: "Sổ chi tiêu"`, `type: "cash"`, `allowNegative: true`. Có unique index `(userId, systemKey)` cho `systemKey` kiểu chuỗi.
- **Số dư:** vẫn cập nhật `balance` và `revision` của ví khi thêm/sửa/xóa. Khoản cũ giữ ví cũ, kể cả ví đã lưu trữ; nếu kết quả âm thì đặt `allowNegative: true` thay vì báo lỗi.
- **Chỉ `kind: "transaction"`** được hiện, sửa, xóa, tính tổng. Dòng `transfer`/`opening` coi như không tồn tại (404).
- **Ghi chú:** lưu vào `description`, đặt `notes: ""`. Ghi chú trống thì `description` là tên danh mục. Khi đọc: `description` trùng tên danh mục và `notes` trống → `note: ""`; có `notes` cũ → nối `description + " — " + notes`. Sửa khoản mà không gửi `note` thì giữ ghi chú cũ; nếu đang không có ghi chú và đổi danh mục thì `description` đổi theo.
- **Tìm kiếm** không phân biệt hoa thường trong `description` và `notes`; ký tự đặc biệt của regex được coi là chữ thường.
- **Ngày:** lưu bằng `parseFinancialDate`, trả bằng `dayInZone`.
- **Lỗi:** `CATEGORY_TYPE_MISMATCH` 400; `SYSTEM_CATEGORY` 403 khi sửa/xóa danh mục mặc định; `CATEGORY_EXISTS` 409; `REPLACEMENT_REQUIRED` 400 khi xóa danh mục đã có giao dịch mà không chọn danh mục thay thế cùng loại.

### 4.2 Savings (A)

```ts
type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  progress: number;
  deadline: string | null;
  notes: string;
};
type Contribution = { id: string; amount: number; date: string; notes: string };
```

| API                                                       | Vào                                                 | Ra                           |
| --------------------------------------------------------- | --------------------------------------------------- | ---------------------------- |
| `GET /savings-goals`                                      | –                                                   | `{ items: SavingsGoal[] }`   |
| `POST /savings-goals`                                     | `name` 1–100, `targetAmount`, `deadline?`, `notes?` | `SavingsGoal`                |
| `PATCH /savings-goals/:id`                                | các trường trên, đều tùy chọn                       | `SavingsGoal`                |
| `DELETE /savings-goals/:id`                               | –                                                   | –                            |
| `GET /savings-goals/:id/contributions`                    | `page?`, `limit?`                                   | `Page<Contribution>`         |
| `POST /savings-goals/:id/contributions`                   | `amount`, `date`, `notes?`                          | `{ goal, contribution }`     |
| `DELETE /savings-goals/:id/contributions/:contributionId` | –                                                   | `SavingsGoal` với mã **200** |

`progress` làm tròn một chữ số thập phân và được vượt 100. Góp hoặc hoàn tác không đụng tới sổ chi tiêu. Hoàn tác lần hai trả 404. Collection cũ: `goals`, `goalcontributions`.

### 4.3 Reports (A)

`GET /reports/overview?months=6|12&endMonth=YYYY-MM` (mặc định 6 tháng, kết thúc tháng này):

```ts
type ReportOverview = {
  endMonth: string;
  months: { month: string; income: number; expense: number; net: number }[];
  categories: {
    categoryId: string;
    name: string;
    amount: number;
    months: number[];
  }[];
  totalIncome: number;
  totalExpense: number;
  comparison: { incomeChange: number | null; expenseChange: number | null };
};
```

`categories` chỉ gồm khoản chi, giảm dần theo tiền; danh mục đã xóa có tên "Khác". `comparison` so tháng cuối với tháng liền trước, một chữ số thập phân, `null` khi tháng trước bằng 0. Kết quả phải khớp `planningService.reports` hiện có.

```ts
// ledger/types.ts
export type LedgerRow = {
  type: EntryType;
  amount: number;
  date: Date;
  categoryId: string;
};
export interface LedgerReader {
  rows(
    userId: string,
    start: Date,
    end: Date,
    session: ClientSession,
  ): Promise<LedgerRow[]>;
  categoryNames(
    userId: string,
    session: ClientSession,
  ): Promise<Map<string, string>>;
}
```

### 4.4 Training (B)

```ts
type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  isSystem: boolean;
};
type LiftSet = { weight: number; reps: number };
type Workout = {
  id: string;
  kind: "strength";
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  exercises: { exerciseId: string; name: string; sets: LiftSet[] }[];
};
type Run = {
  id: string;
  kind: "run";
  date: string;
  distanceKm: number;
  durationSeconds: number;
  paceSecondsPerKm: number;
  notes: string;
  revision: number;
};
type Range = "30d" | "90d" | "1y" | "all"; // mặc định 90d
```

| API                                  | Vào                                                                                  | Ra                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `GET /training/exercises`            | –                                                                                    | `{ items: Exercise[] }`                                        |
| `POST /training/exercises`           | `name` 1–100, `muscleGroup`                                                          | `Exercise`                                                     |
| `DELETE /training/exercises/:id`     | –                                                                                    | –                                                              |
| `GET /training/exercises/:id/last`   | `excludeWorkoutId?`                                                                  | `{ date: string \| null; sets: LiftSet[] }`                    |
| `POST /training/workouts`            | `date`, `durationMinutes?`, `notes?`, `exercises: { exerciseId, sets: LiftSet[] }[]` | `Workout`                                                      |
| `GET /training/workouts/:id`         | –                                                                                    | `Workout`                                                      |
| `PUT /training/workouts/:id`         | như POST, thêm `revision`                                                            | `Workout`                                                      |
| `DELETE /training/workouts/:id`      | `revision`                                                                           | –                                                              |
| `POST /training/runs`                | `date`, `distanceKm`, `durationSeconds`, `notes?`                                    | `Run`                                                          |
| `PUT /training/runs/:id`             | như POST, thêm `revision`                                                            | `Run`                                                          |
| `DELETE /training/runs/:id`          | `revision`                                                                           | –                                                              |
| `GET /training/history`              | `page?`, `limit?`                                                                    | `Page<Workout \| Run>`, mới nhất trước                         |
| `GET /training/progress/strength`    | `exerciseId`, `range?`                                                               | xem dưới                                                       |
| `GET /training/progress/running`     | `range?`                                                                             | xem dưới                                                       |
| `GET /training/body-weight`          | `range?`                                                                             | `{ items: { date: string; weight: number }[] }`, cũ nhất trước |
| `PUT /training/body-weight/:date`    | `weight` >0, ≤500                                                                    | `{ date, weight }`                                             |
| `DELETE /training/body-weight/:date` | –                                                                                    | –                                                              |
| `GET /training/summary`              | –                                                                                    | `{ sessionsThisWeek: number; last: Workout \| Run \| null }`   |

```ts
type StrengthProgress = {
  exerciseId: string;
  name: string;
  points: { date: string; weight: number; reps: number }[]; // hiệp tốt nhất mỗi ngày, cũ nhất trước
  record: { date: string; weight: number; reps: number } | null;
}; // toàn bộ lịch sử
type RunningProgress = {
  points: { date: string; distanceKm: number; paceSecondsPerKm: number }[];
  longest: Run | null;
  totalRuns: number;
  totalDistanceKm: number;
}; // trong khoảng đã chọn
```

Quy tắc:

- **Giới hạn:** 1–30 bài/buổi, 1–30 hiệp/bài; `weight` 0–1000; `reps` nguyên 1–1000; `durationMinutes` >0, ≤1440 hoặc `null`; `distanceKm` 0,01–500, tối đa hai chữ số thập phân; `durationSeconds` nguyên 1–172800; `notes` ≤2000. Nhóm cơ dùng danh sách hiện có. Cho phép ngày hôm nay hoặc quá khứ; ngày tương lai trả 400 `FUTURE_DATE`.
- **Lưu cả buổi trong một transaction.** Một bài xuất hiện hai lần trả 400 `DUPLICATE_EXERCISE`. Thứ tự bài và hiệp giữ như đã gửi.
- **Sửa buổi:** xóa mềm hiệp cũ rồi ghi hiệp mới. Với buổi cũ, hiệp trùng `exerciseId` và `setNumber` giữ nguyên `setType`, `rpe`, `done`; bài đã xóa vẫn sửa được nếu vốn nằm trong buổi đó.
- **Revision** không khớp trả 409 `TRAINING_CHANGED`.
- **Hiệp tốt nhất:** kg cao nhất, bằng nhau thì nhiều lần hơn, vẫn bằng thì ngày sớm hơn. Bỏ qua hiệp `done: false` và `setType: "warmup"`. Bài 0 kg vẫn có kỷ lục theo số lần.
- **Tốc độ** = `Math.round(durationSeconds / distanceKm)`.
- **Tuần** bắt đầu thứ Hai theo múi giờ tài khoản; `sessionsThisWeek` đếm cả tạ và chạy.
- **Cân nặng:** ghi lại cùng ngày thì cập nhật bản cũ. Khi xóa, nếu bản cũ còn số đo khác thì chỉ đặt `weight: null`.
- **Bài mặc định** không xóa được: 403 `SYSTEM_EXERCISE`.
- Collection cũ: `exercises`, `workout_sessions`, `workout_sets`, `body_metrics`. Collection mới: `runs`.

### 4.5 Todos (B)

```ts
type Recurrence = "none" | "daily" | "weekly" | "monthly";
type Todo = {
  id: string;
  title: string;
  deadline: string | null;
  important: boolean;
  recurrence: Recurrence;
  done: boolean;
  completedAt: string | null;
  overdue: boolean;
  revision: number;
};
```

| API                        | Vào                                                           | Ra                                                                 |
| -------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `GET /todos`               | `view=today\|open\|done` (mặc định `open`), `page?`, `limit?` | `Page<Todo>`                                                       |
| `POST /todos`              | `title` 1–200, `deadline?`, `important?`, `recurrence?`       | `Todo`                                                             |
| `PATCH /todos/:id`         | `revision` và các trường trên                                 | `Todo`                                                             |
| `POST /todos/:id/complete` | `revision`                                                    | `{ item: Todo; next: Todo \| null }`                               |
| `POST /todos/:id/reopen`   | `revision`                                                    | `Todo`                                                             |
| `DELETE /todos/:id`        | `revision`                                                    | –                                                                  |
| `GET /todos/summary`       | –                                                             | `{ today: number; overdue: number; items: Todo[] }`, tối đa 5 việc |

Quy tắc:

- Chỉ lấy task có `createdBy` là mình, `coupleId: null`, `kind: "task"`, chưa xóa, khác `CANCELLED`. Không lọc theo danh sách cũ. Collection `tasks`.
- `today` là việc chưa xong có hạn ≤ hôm nay. `open` là mọi việc chưa xong. Sắp xếp: có hạn trước, hạn sớm trước, quan trọng trước, mới tạo trước. `done` xếp theo `completedAt` giảm dần. `summary.today` chỉ đếm hạn đúng hôm nay; `overdue` đếm riêng.
- `important` = ưu tiên `HIGH` hoặc `URGENT`. Bật khi đang tắt → `HIGH`; tắt khi đang bật → `MEDIUM`; không đổi thì giữ ưu tiên cũ.
- `done` = trạng thái `DONE`. Mở lại → `TODO`, xóa `completedAt` và `completedBy`.
- Việc lặp mà không có hạn trả 400 `DEADLINE_REQUIRED`, kể cả khi sửa.
- **Tick xong việc lặp:** tạo đúng một việc kế tiếp với `sourceTaskId` là việc vừa xong. Kỳ kế tiếp là kỳ đầu tiên vừa sau hạn cũ vừa không sớm hơn hôm nay. Lặp tháng neo theo `anchorDay`: 31/01 → 28/02 → 31/03. Mở lại rồi tick lần nữa không tạo thêm; khi đó `next: null`.
- `complete` trên việc đã xong và `reopen` trên việc đang mở trả nguyên trạng thái, không tăng revision, `next: null`. Hai thao tác này kiểm tra trạng thái trước revision.
- Revision không khớp trả 409 `TODO_CHANGED`.
- Khi tạo vẫn ghi `creatorName` = tên người dùng và các giá trị mặc định cũ, để bản web cũ còn đọc được.

## 5. Những tình huống dễ hỏng

Mỗi dòng phải có test ở phiếu ghi trong ngoặc.

1. Tài khoản mới ghi khoản chi đầu tiên khi chưa có thu nhập (A1).
2. Khoản ghi lúc 00:30 ngày 1 theo giờ Việt Nam phải thuộc đúng tháng và đúng ngày (A1).
3. Dữ liệu cũ thiếu trường mới hoặc nằm ở ví/danh sách đã lưu trữ vẫn đọc và sửa được (A1, B1).
4. Bấm tick hai lần liên tiếp vào việc lặp chỉ sinh một việc kế tiếp (B1).
5. Lưu buổi tập có một bài sai thì không để lại buổi tập dở dang (B1).

---

## 6. Giai đoạn 1

### Phiếu A1 — Sổ, tiết kiệm, báo cáo

**File được sửa:** `apps/api/src/modules/{ledger,savings,reports}/**` (tạo mới); `apps/api/src/app.ts` (chỉ thêm import và ba dòng `app.use("/api", ...)`).

**Đọc để chuyển logic, không sửa, không import:** `modules/finance/*`, `modules/planning/*`, `seeds/categories.ts`.

#### A1.1 Danh mục và ví ẩn

`CategoryService(repo, users, transactions)`: `list`, `create`, `update`, `remove`. `LedgerWalletProvider(repo)`: `getOrCreate(userId, session)`. `ledger/seed.ts`: `seedLedgerCategories()` cùng `systemKey` và dữ liệu như seed cũ.

- [ ] Test: tạo/sửa/xóa danh mục; tên trùng khác hoa thường → `CATEGORY_EXISTS`; sửa danh mục mặc định → 403; xóa danh mục đang dùng có và không có `replacementId`; danh mục của người khác → 404.
- [ ] Test: gọi `getOrCreate` hai lần trả cùng một ví và ví cho phép âm; hai khoản đầu tiên gửi song song vẫn chỉ tạo một ví.
- [ ] Viết code, test đạt, commit `feat(api): add ledger categories and default wallet`.

#### A1.2 Khoản thu chi và tổng kết

`LedgerService(entries, categories, wallets, users, transactions, clock)`: `list`, `create`, `update`, `remove`, `summary`. `MongoLedgerReader implements LedgerReader`.

- [ ] Test: chi 45.000 ở sổ trống → 201, tổng `{ income: 0, expense: 45000, net: -45000 }`.
- [ ] Test: sửa 45.000 → 60.000 rồi xóa; số dư ví trở về 0.
- [ ] Test: khoản cũ ở ví không cho âm và ví đã lưu trữ vẫn sửa được; `transfer`/`opening` không hiện và không tính.
- [ ] Test: tình huống 2 mục 5; đủ các nhánh của quy tắc ghi chú; tìm `a.b` không khớp `axb`; người khác đọc/sửa/xóa → 404.
- [ ] Test service thuần với repository giả, không cần MongoDB.
- [ ] Viết code, test đạt, commit `feat(api): add single ledger entries and summary`.

#### A1.3 Tiết kiệm

`SavingsService(repo, users, transactions)`: `list`, `create`, `update`, `remove`, `contribute`, `contributions`, `undoContribution`.

- [ ] Test: mục tiêu 1.000.000, góp 250.000 → `progress: 25`; hoàn tác → 0; hoàn tác lần hai → 404; góp quá mục tiêu → trên 100; không sinh khoản nào trong `transactions`; người khác → 404.
- [ ] Viết code, test đạt, commit `feat(api): add savings goals module`.

#### A1.4 Báo cáo

`ReportService(reader: LedgerReader, users, transactions, clock)`: `overview`.

- [ ] Test với `LedgerReader` giả: đủ 6 và 12 tháng kể cả tháng trống; qua năm mới; `null` khi tháng trước bằng 0; danh mục đã xóa → "Khác".
- [ ] Test đối chiếu: cùng dữ liệu, kết quả bằng `planningService.reports` cũ (được import bản cũ trong riêng test này; test sẽ bị xóa ở giai đoạn 2).
- [ ] Viết code, nối ba router vào `app.ts`, test đạt, commit `feat(api): add monthly report module`.

### Phiếu B1 — Tập luyện, việc cần làm

**File được sửa:** `apps/api/src/modules/{training,todos}/**` (tạo mới); `apps/api/src/app.ts` (chỉ thêm import và hai dòng `app.use("/api", ...)`).

**Đọc để chuyển logic, không sửa, không import:** `modules/fitness/*`, `modules/tasks/{models,service}.ts`, `nextOccurrence` trong `modules/planning/service.ts`.

#### B1.1 Bài tập và buổi tập tạ

`ExerciseService(repo, users, transactions)`: `list`, `create`, `remove`, `last`. `WorkoutService(workouts, exercises, users, transactions, clock)`: `create`, `get`, `update`, `remove`. `training/seed.ts`: `seedTrainingExercises()` như seed cũ.

- [ ] Test: lưu 2 bài × 3 hiệp, đọc lại đúng thứ tự; bài sai → không còn session hay set nào; bài trùng → 400; ngày tương lai → 400.
- [ ] Test: sửa số hiệp 3 → 2 → 4 không vướng unique index; revision cũ → 409; người khác → 404.
- [ ] Test: buổi cũ có `rpe` và `setType` giữ nguyên sau khi sửa; `last` bỏ qua `excludeWorkoutId`.
- [ ] Viết code, test đạt, commit `feat(api): add atomic strength workouts`.

#### B1.2 Chạy bộ và cân nặng

`RunService(repo, users, transactions, clock)`: `create`, `update`, `remove`. `BodyWeightService(repo, users, transactions, clock)`: `list`, `put`, `remove`.

- [ ] Test: 5 km trong 1500 giây → tốc độ 300; `5.123` km → 400; 0 km → 400; revision cũ → 409.
- [ ] Test: ghi cân nặng hai lần cùng ngày → một bản ghi; xóa bản cũ còn số đo eo → eo vẫn còn.
- [ ] Viết code, test đạt, commit `feat(api): add runs and body weight`.

#### B1.3 Lịch sử và tiến độ

`TrainingHistoryService`: `history`, `summary`. `ProgressService`: `strength`, `running`. Cả hai nhận repository, `users`, `transactions`, `clock`.

- [ ] Test: lịch sử trộn tạ và chạy, phân trang không trùng hoặc sót; phân trang làm ở MongoDB, không tải hết về bộ nhớ.
- [ ] Test: kỷ lục 60×8 thắng 60×6, 62,5×1 thắng 60×8; hiệp khởi động và chưa tick bị bỏ; bài 0 kg xếp theo số lần; kỷ lục nằm ngoài `range` vẫn trả về.
- [ ] Test: tối Chủ nhật và sáng thứ Hai giờ Việt Nam thuộc hai tuần khác nhau.
- [ ] Viết code, test đạt, commit `feat(api): add training history and progress`.

#### B1.4 Việc cần làm

`todos/recurrence.ts`: `nextDeadline(deadline: string, recurrence: Exclude<Recurrence, "none">, anchorDay: number, today: string): string`, dùng bảng chiến lược theo loại lặp. `TodoService(repo, users, transactions, clock)`: `list`, `create`, `update`, `complete`, `reopen`, `remove`, `summary`.

- [ ] Test `nextDeadline`: hằng ngày quá hạn 10 ngày → hôm nay; tick sớm trước hạn → kỳ sau hạn; tuần; 31/01 → 28/02 → 31/03; năm nhuận.
- [ ] Test: tick hai lần, tick song song, mở lại rồi tick lần nữa đều chỉ có một việc kế tiếp.
- [ ] Test: ba `view` đúng nội dung và thứ tự; `URGENT` cũ giữ nguyên khi chỉ sửa tên; việc chung, việc mua sắm, việc đã hủy không hiện; người khác → 404.
- [ ] Viết code, nối hai router vào `app.ts`, test đạt, commit `feat(api): add simple todos module`.

### Phần của Claude — Frontend và review

- [ ] Web gọi API qua file `api.ts` của từng tính năng trong `apps/web/src/features/{ledger,savings,reports,training,todos}`; test dùng dữ liệu giả đúng hợp đồng mục 4, nên không phải chờ A và B.
- [ ] Khung web mới: 4 mục menu, trang Tổng quan ghép từ ba API `summary`, bỏ trang và hiệu ứng thừa.
- [ ] Lần lượt: Sổ → Tiết kiệm → Báo cáo → Tập luyện → Việc cần làm → Cài đặt.
- [ ] Review A1 và B1 theo mục 8, sửa lỗi, gộp vào `simplify/main`, nối dữ liệu thật và kiểm tra trên trình duyệt.

---

## 7. Giai đoạn 2

### Phiếu A2 — Gỡ backend cũ

**File được sửa:** `apps/api/src/**` trừ `src/tests/workflows.test.ts`; `apps/api/package.json`; `apps/api/eslint.config.mjs`; `apps/api/jest.config.cjs`; `scripts/render-server.cjs`.

- [ ] Xóa module `couples`, `shared`, `planning`, `notifications`, `admin`, `dashboard`, `finance`, `fitness`, `tasks`; hai tác vụ nền trong `server.ts` và `render-server.cjs`; `seeds/categories.ts`; script `admin-grant`, `admin-revoke`, `admin-list`, `migrate-tasks`; `splitEqual`; test đối chiếu báo cáo.
- [ ] `config/db.ts` khởi tạo index và seed từ module mới. `config/openapi.ts` ghép từ module mới.
- [ ] Bỏ `coupleId` và `role` khỏi `req.user`, `publicUser`, model và luật xóa tài khoản. Giữ `disabledAt`. Không xóa trường nào trong dữ liệu đã lưu.
- [ ] `REGISTRATION_OPEN` trong `config/environment.ts`: nhận `true/1/false/0`; mặc định `false` ở production, `true` ở nơi khác. Đăng ký khi đóng trả 403 `REGISTRATION_CLOSED`; `GET /auth/registration-status` trả đúng giá trị.
- [ ] Giữ lệnh `admin:reset-password`, bỏ phần ghi nhật ký quản trị của nó.
- [ ] Test: mặc định và giá trị đặt tay của biến; xóa tài khoản từng thuộc cặp đôi thành công; đường dẫn API cũ trả 404; khởi động hai lần không nhân đôi seed.
- [ ] `rg -i "couple|settlement|notification|shared-|adminAudit" apps/api/src` chỉ còn điều kiện `coupleId: null` và phần khai báo của nó trong `todos`. Commit `refactor(api): remove legacy modules`.

Test `workflows.test.ts` do B viết lại, nên A được phép bỏ qua riêng file này khi chạy test và phải ghi rõ trong báo cáo.

### Phiếu B2 — Test luồng, demo, tài liệu, triển khai

**File được sửa:** `apps/api/src/tests/workflows.test.ts`, `scripts/**` trừ `render-server.cjs`, `README.md`, `docs/**` trừ `docs/archive/superpowers/**`, `.env.example`, `.env.production.example`, `render.yaml`, `docker-compose*.yml`, `.github/**`.

- [ ] `workflows.test.ts` gồm bốn luồng qua HTTP: đăng ký → ghi chi → tổng tháng → báo cáo; tạo mục tiêu → góp → hoàn tác; lưu buổi tạ và buổi chạy → lịch sử → tiến độ; tạo việc lặp → tick → có một việc kế tiếp. Mỗi luồng kiểm tra tài khoản thứ hai không thấy dữ liệu.
- [ ] `seed-demo-local.cjs` chỉ dùng API mới và một tài khoản demo; giữ kiểm tra chỉ chạy ở loopback/development; chạy hai lần không nhân đôi. Chỉ viết và kiểm tra cú pháp, không chạy.
- [ ] Thêm `REGISTRATION_OPEN` vào file mẫu env, `render.yaml` và Compose. Hướng dẫn: đặt `true`, tạo tài khoản, đặt lại `false`.
- [ ] Viết lại README và `docs/API.md` cho web mới. Chuyển tài liệu giai đoạn cũ vào `docs/archive/`. Bỏ hướng dẫn trang quản trị.
- [ ] CI và các script `check:*`, `test:ops` vẫn đạt. Commit `docs: align demo, docs and deployment with simplified app`.

### Phần của Claude — Hoàn thiện

- [ ] Xóa trang, CSS, thư viện web không còn dùng (ví dụ `@dnd-kit`) và test cũ.
- [ ] Review A2 và B2 theo mục 8, sửa lỗi, gộp.
- [ ] Kiểm tra trên trình duyệt ở cỡ máy tính và điện thoại: ghi chi, góp tiết kiệm, báo cáo, buổi tạ, buổi chạy, việc lặp, đăng nhập lại, xóa tài khoản thử.
- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run check:pwa`, `npm run test:ops`, `npm run format:check` đều đạt.

## 8. Kiểm tra và báo cáo

Trước khi báo xong, A và B chạy từ thư mục gốc của mình:

```powershell
npx prettier --check <các file hoặc thư mục bạn đã sửa>
npm run lint -w @mam-chung/api
npm test -w @mam-chung/api
npm run build -w @mam-chung/api
git status --short
```

Báo cáo gửi lại gồm: nhánh và commit cuối; việc đã xong/chưa xong; kết quả thật của từng lệnh (số test đạt/hỏng); chỗ làm khác kế hoạch và lý do; file ngoài phiếu cần sửa.

Claude review theo thứ tự: đúng hợp đồng API → quyền sở hữu và transaction → năm tình huống ở mục 5 → ranh giới module và SOLID → test có thực sự bắt lỗi → code thừa. Claude tự chạy lại toàn bộ lệnh, không dựa vào báo cáo.
