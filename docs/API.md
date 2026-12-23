# Tài liệu API Mầm Chung

Tất cả đường dẫn nghiệp vụ dưới đây đều mang tiền tố `/api` và trao đổi JSON UTF-8.

- **Tài liệu trực quan (Swagger UI):** `GET /api/docs` (tắt mặc định ở `NODE_ENV=production`; bật bằng `ENABLE_API_DOCS=true`).
- **Đặc tả OpenAPI 3.0.3:** `GET /api/openapi.json`.
- **Mã trạng thái chuẩn:** tạo mới trả `201`, xóa trả `204` (riêng hoàn tác khoản góp tiết kiệm trả `200` kèm mục tiêu sau cập nhật), các thao tác đọc/sửa còn lại trả `200`.
- **Định dạng lỗi thống nhất:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Dữ liệu không hợp lệ.",
      "details": []
    }
  }
  ```
- **Quyền sở hữu và bảo mật:** `userId` luôn lấy từ phiên đăng nhập phía máy chủ (`Authorization: Bearer <accessToken>`). Mọi schema Zod đều `.strict()`, từ chối trường lạ. Tài nguyên không tồn tại hoặc thuộc tài khoản khác đều trả **`404 NOT_FOUND`**.
- **Phân trang chuẩn:** `Page<T> = { items: T[]; total: number; page: number; limit: number }` với `page` mặc định `1`, `limit` mặc định `20` (tối đa `100`).
- **Tiền tệ & ngày tháng:** tiền là số nguyên VND (`> 0`, an toàn trong `Number.MAX_SAFE_INTEGER`); ngày gửi và nhận theo định dạng `YYYY-MM-DD` tính trong múi giờ IANA của tài khoản.

---

## 1. Hệ thống, Xác thực và Tài khoản

| Method | Endpoint                        | Nội dung                                                                    | Xác thực |
| ------ | ------------------------------- | --------------------------------------------------------------------------- | -------- |
| GET    | `/api/health`                   | `200` khi MongoDB sẵn sàng, `503` khi chưa kết nối                          | Không    |
| GET    | `/api/auth/registration-status` | `{ open: boolean }` theo biến môi trường `REGISTRATION_OPEN`                | Không    |
| POST   | `/api/auth/register`            | `{ name, email, password }` → `201 { accessToken, user }`                   | Không    |
| POST   | `/api/auth/login`               | `{ email, password }` → `200 { accessToken, user }`                         | Không    |
| POST   | `/api/auth/refresh`             | Xoay vòng cookie `refreshToken` → `200 { accessToken, user }`               | Cookie   |
| POST   | `/api/auth/logout`              | Thu hồi phiên hiện tại và xóa cookie → `204`                                | Bearer   |
| POST   | `/api/auth/change-password`     | `{ currentPassword, newPassword }`, thu hồi mọi phiên → `204`               | Bearer   |
| GET    | `/api/users/me`                 | Hồ sơ tài khoản hiện tại `{ id, email, name, avatar, timezone, createdAt }` | Bearer   |
| PUT    | `/api/users/me`                 | Cập nhật `{ name?, avatar?, timezone? }` (avatar là HTTPS URL/null)         | Bearer   |
| DELETE | `/api/users/me`                 | `{ password }` — xóa mềm, ẩn danh thông tin và thu hồi mọi phiên → `204`    | Bearer   |

Khi máy cá nhân đặt `LOCAL_USER_EMAIL` (không dùng được ở production), `POST /api/auth/refresh` mở thẳng tài khoản đó mà không cần cookie và trả thêm `local: true`.

Quy tắc xác thực:

- `REGISTRATION_OPEN` nhận `true`/`1`/`false`/`0`; mặc định `false` ở `production`, `true` ở môi trường khác. Khi đóng, `POST /api/auth/register` trả `403 REGISTRATION_CLOSED`.
- Access token JWT (`HS256`, hạn 15 phút) đi kèm kiểm tra trạng thái người dùng và phiên trong MongoDB. Refresh token (7 ngày) chỉ đặt trong cookie `httpOnly` (`SameSite=Strict`, `Secure` ở production, path `/api/auth`), không bao giờ xuất hiện trong JSON.
- Nhập sai mật khẩu 5 lần liên tiếp tạm khóa đăng nhập 15 phút (`423`). Các yêu cầu thay đổi dữ liệu có `Origin` khác `CORS_ORIGIN` bị chặn với `403 ORIGIN_FORBIDDEN`.

---

## 2. Sổ chi tiêu (`/api/ledger`)

### Kiểu dữ liệu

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

### Endpoints

| Method | Endpoint                     | Vào                                                            | Ra                                                    |
| ------ | ---------------------------- | -------------------------------------------------------------- | ----------------------------------------------------- |
| GET    | `/api/ledger/categories`     | –                                                              | `{ items: Category[] }`                               |
| POST   | `/api/ledger/categories`     | `{ name (1..60), type, icon? }`                                | `201 Category`                                        |
| PATCH  | `/api/ledger/categories/:id` | `{ name?, icon? }`                                             | `200 Category`                                        |
| DELETE | `/api/ledger/categories/:id` | `{ replacementId? }`                                           | `204`                                                 |
| GET    | `/api/ledger/entries`        | `month?`, `type?`, `categoryId?`, `search?`, `page?`, `limit?` | `200 Page<Entry>` (mới nhất trước)                    |
| POST   | `/api/ledger/entries`        | `{ type, amount, categoryId, date, note? (≤1200) }`            | `201 Entry`                                           |
| PATCH  | `/api/ledger/entries/:id`    | Các trường của `POST`, đều tùy chọn                            | `200 Entry`                                           |
| DELETE | `/api/ledger/entries/:id`    | –                                                              | `204`                                                 |
| GET    | `/api/ledger/summary`        | `month?` (`YYYY-MM`, mặc định tháng hiện tại)                  | `200 LedgerSummary` (`byCategory` giảm dần theo tiền) |

Quy tắc:

- Khoản thu/chi mới tự động gắn vào ví mặc định ẩn của người dùng (`allowNegative: true`), nên có thể ghi khoản chi ngay từ đầu mà không cần khai báo ví hay số dư ban đầu.
- Chỉ hiển thị và tính tổng các dòng giao dịch thực (`kind: "transaction"`). Tìm kiếm `search` không phân biệt hoa thường và thoát ký tự đặc biệt regex.
- Mã lỗi nghiệp vụ: `CATEGORY_TYPE_MISMATCH` (`400`), `SYSTEM_CATEGORY` (`403` khi sửa/xóa danh mục mặc định), `CATEGORY_EXISTS` (`409`), `REPLACEMENT_REQUIRED` (`400` khi xóa danh mục đã có giao dịch mà thiếu danh mục thay thế cùng loại).

---

## 3. Mục tiêu tiết kiệm (`/api/savings-goals`)

### Kiểu dữ liệu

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

type Contribution = {
  id: string;
  amount: number;
  date: string;
  notes: string;
};
```

### Endpoints

| Method | Endpoint                                               | Vào                                                  | Ra                             |
| ------ | ------------------------------------------------------ | ---------------------------------------------------- | ------------------------------ |
| GET    | `/api/savings-goals`                                   | –                                                    | `200 { items: SavingsGoal[] }` |
| POST   | `/api/savings-goals`                                   | `{ name (1..100), targetAmount, deadline?, notes? }` | `201 SavingsGoal`              |
| PATCH  | `/api/savings-goals/:id`                               | Các trường trên, đều tùy chọn                        | `200 SavingsGoal`              |
| DELETE | `/api/savings-goals/:id`                               | –                                                    | `204`                          |
| GET    | `/api/savings-goals/:id/contributions`                 | `page?`, `limit?`                                    | `200 Page<Contribution>`       |
| POST   | `/api/savings-goals/:id/contributions`                 | `{ amount, date, notes? }`                           | `201 { goal, contribution }`   |
| DELETE | `/api/savings-goals/:id/contributions/:contributionId` | –                                                    | **`200 SavingsGoal`**          |

Quy tắc:

- `progress` làm tròn 1 chữ số thập phân và có thể vượt `100`.
- Khoản góp tiết kiệm là sổ theo dõi độc lập, không tự sinh khoản chi trong sổ chi tiêu. Hoàn tác lần thứ hai trên cùng khoản góp trả `404`.

---

## 4. Báo cáo thu chi (`/api/reports`)

`GET /api/reports/overview?months=6|12&endMonth=YYYY-MM` (mặc định `months=6`, kết thúc ở tháng hiện tại theo múi giờ tài khoản):

```ts
type ReportOverview = {
  endMonth: string;
  months: { month: string; income: number; expense: number; net: number }[];
  days: { date: string; income: number; expense: number }[];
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

- `months` luôn trả đủ 6 hoặc 12 tháng liên tiếp (kể cả tháng không có giao dịch).
- `days` là đủ các ngày của `endMonth`.
- `categories` chỉ gồm khoản chi, xếp giảm dần theo tổng tiền; danh mục đã xóa hiển thị tên `"Khác"`.
- `comparison` so sánh phần trăm tháng cuối với tháng liền trước (làm tròn 1 chữ số thập phân, `null` nếu tháng liền trước bằng `0`).

---

## 5. Tập luyện (`/api/training`)

### Kiểu dữ liệu

```ts
type Range = "30d" | "90d" | "1y" | "all"; // mặc định "90d"

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  isSystem: boolean;
};

type LiftSet = { weight: number; reps: number };

type PlanSlot = { week: number; day: number }; // tuần 1–5, ngày 1–7 (1 là Thứ 2)

type Workout = {
  id: string;
  kind: "strength";
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  exercises: { exerciseId: string; name: string; sets: LiftSet[] }[];
  plan: PlanSlot | null; // buổi này theo ngày nào của lịch tập
  editedAt: string | null; // lần cuối sửa số liệu (ISO), null nếu chưa sửa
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
  editedAt: string | null;
};

type StrengthLift = {
  date: string;
  weight: number;
  reps: number;
  e1rm: number;
};

type StrengthProgress = {
  exerciseId: string;
  name: string;
  points: StrengthLift[]; // hiệp nặng nhất mỗi ngày, e1rm là 1RM ước tính cao nhất trong ngày
  record: { date: string; weight: number; reps: number } | null;
  bestE1rm: StrengthLift | null; // 1RM ước tính cao nhất mọi lúc, null nếu không có tạ
};

type TrainingWeek = {
  week: string; // Thứ 2 của tuần
  sessions: number;
  sets: number;
  volume: number; // tổng kg × số lần
  groups: { group: string; sets: number; volume: number }[]; // nhóm có hiệp, nhiều hiệp nhất trước
};

type RunningProgress = {
  points: { date: string; distanceKm: number; paceSecondsPerKm: number }[];
  longest: Run | null;
  totalRuns: number;
  totalDistanceKm: number;
};
```

### Endpoints

| Method | Endpoint                           | Vào                                                                                                                                      | Ra                                                                                    |
| ------ | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| GET    | `/api/training/exercises`          | –                                                                                                                                        | `200 { items: Exercise[] }`                                                           |
| POST   | `/api/training/exercises`          | `{ name (1..100), muscleGroup }`                                                                                                         | `201 Exercise`                                                                        |
| DELETE | `/api/training/exercises/:id`      | –                                                                                                                                        | `204` (bài mặc định trả `403 SYSTEM_EXERCISE`)                                        |
| GET    | `/api/training/exercises/:id/last` | `excludeWorkoutId?`                                                                                                                      | `200 { date: string \| null; sets: LiftSet[] }`                                       |
| POST   | `/api/training/workouts`           | `{ date, durationMinutes?, notes?, plan?: PlanSlot \| null, exercises: { exerciseId, sets: LiftSet[] }[] }`                              | `201 Workout`                                                                         |
| GET    | `/api/training/workouts/:id`       | –                                                                                                                                        | `200 Workout`                                                                         |
| PUT    | `/api/training/workouts/:id`       | Như `POST`, thêm `revision`                                                                                                              | `200 Workout`                                                                         |
| DELETE | `/api/training/workouts/:id`       | `{ revision }`                                                                                                                           | `204`                                                                                 |
| POST   | `/api/training/runs`               | `{ date, distanceKm, durationSeconds, notes? }`                                                                                          | `201 Run`                                                                             |
| PUT    | `/api/training/runs/:id`           | Như `POST`, thêm `revision`                                                                                                              | `200 Run`                                                                             |
| DELETE | `/api/training/runs/:id`           | `{ revision }`                                                                                                                           | `204`                                                                                 |
| GET    | `/api/training/history`            | `page?`, `limit?`                                                                                                                        | `200 Page<Workout \| Run>` (mới nhất trước)                                           |
| GET    | `/api/training/plan-log`           | –                                                                                                                                        | `200 { items: { workoutId, date, week, day }[] }` (cũ nhất trước, chỉ buổi có `plan`) |
| GET    | `/api/training/progress/strength`  | `exerciseId`, `range?`                                                                                                                   | `200 StrengthProgress`                                                                |
| GET    | `/api/training/progress/running`   | `range?`                                                                                                                                 | `200 RunningProgress`                                                                 |
| GET    | `/api/training/progress/weekly`    | `range?`                                                                                                                                 | `200 { weeks: TrainingWeek[] }` (cũ nhất trước)                                       |
| GET    | `/api/training/body-weight`        | `range?`                                                                                                                                 | `200 { items: BodyEntry[] }` (cũ nhất trước)                                          |
| PUT    | `/api/training/body-weight/:date`  | `{ weight? (kg, >0, ≤500), waist?, chest?, shoulders?, hips?, arm?, thigh?, calf? (cm, >0, ≤300) }`, ít nhất một số; `null` để xóa số đó | `200 BodyEntry` (chỉ gồm các số đã đo)                                                |
| DELETE | `/api/training/body-weight/:date`  | –                                                                                                                                        | `204`                                                                                 |
| GET    | `/api/training/summary`            | –                                                                                                                                        | `200 { sessionsThisWeek: number; last: Workout \| Run \| null }`                      |

Quy tắc:

- **Giới hạn:** `1–30` bài/buổi, `1–30` hiệp/bài; `weight` `0–1000`; `reps` nguyên `1–1000`; `durationMinutes` `>0, ≤1440` hoặc `null`; `distanceKm` `0.01–500` (tối đa 2 chữ số thập phân); `durationSeconds` nguyên `1–172800`; `notes` `≤2000`; nhóm cơ thuộc `["Ngực", "Lưng", "Chân", "Vai", "Tay", "Bụng", "Toàn thân"]`. Ngày trong tương lai trả `400 FUTURE_DATE`.
- **Nguyên tử:** buổi tập tạ lưu toàn bộ buổi và hiệp trong một transaction; trùng bài trong cùng buổi trả `400 DUPLICATE_EXERCISE`; sai bài tập rollback toàn bộ buổi.
- **Tốc độ chạy:** `paceSecondsPerKm = Math.round(durationSeconds / distanceKm)`.
- **Tiến độ & kỷ lục:** hiệp tốt nhất xét mức tạ cao nhất → nhiều lần lặp hơn → ngày sớm hơn (bỏ hiệp khởi động/chưa hoàn thành; bài `0 kg` xét theo số lần). `record` của bài tạ tính trên toàn bộ lịch sử kể cả ngoài `range`. Tuần trong `summary` bắt đầu từ thứ Hai theo múi giờ tài khoản.
- **1RM ước tính (Epley):** `e1rm = kg × (1 + số lần ÷ 30)`, 1 lần thì bằng số kg, làm tròn 0,1 kg; chính xác nhất khi ≤ 12 lần.
- **Theo tuần:** tính hiệp đã làm, không tính hiệp khởi động và buổi đã xóa. Có đủ mọi tuần từ tuần chứa ngày đầu khoảng (với `all` là tuần của buổi đầu tiên) đến tuần này; tuần đầu tính trọn tuần. `sessions` chỉ đếm buổi có hiệp được tính.
- **Nhãn lịch và dấu sửa:** `plan` bỏ trống là `null`. `editedAt` chỉ đổi khi số liệu đổi: với buổi tập là ngày, số phút, ghi chú, bài, hiệp, kg, số lần; với buổi chạy là ngày, quãng đường, thời gian, ghi chú. Chỉ đổi `plan` hoặc khoảng trắng ở ghi chú thì không tính là sửa.
- **Xung đột phiên bản:** sai `revision` khi sửa/xóa trả `409 TRAINING_CHANGED`.

---

## 6. Việc cần làm (`/api/todos`)

### Kiểu dữ liệu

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
  estimateMinutes: number | null;
  timeSpentSeconds: number;
  overdue: boolean;
  revision: number;
};
```

### Endpoints

| Method | Endpoint                  | Vào                                                                          | Ra                                                                                                         |
| ------ | ------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| GET    | `/api/todos`              | `view=today\|expired\|open\|done` (mặc định `open`), `page?`, `limit?`       | `200 Page<Todo>`                                                                                           |
| PUT    | `/api/todos/order`        | `{ ids: string[] }` (1–200 ID khác nhau)                                     | `204`                                                                                                      |
| POST   | `/api/todos`              | `{ title (1..200), deadline?, important?, recurrence?, estimateMinutes? }`   | `201 Todo`                                                                                                 |
| PATCH  | `/api/todos/:id`          | `{ revision, title?, deadline?, important?, recurrence?, estimateMinutes? }` | `200 Todo`                                                                                                 |
| POST   | `/api/todos/:id/time`     | `{ seconds }` (số nguyên 1–43200)                                            | `200 Todo`                                                                                                 |
| POST   | `/api/todos/:id/complete` | `{ revision }`                                                               | `200 { item: Todo; next: Todo \| null }`                                                                   |
| POST   | `/api/todos/:id/reopen`   | `{ revision }`                                                               | `200 Todo`                                                                                                 |
| DELETE | `/api/todos/:id`          | `{ revision }`                                                               | `204`                                                                                                      |
| GET    | `/api/todos/summary`      | –                                                                            | `200 { today: number; overdue: number; items: Todo[] }` (tối đa 5)                                         |
| GET    | `/api/todos/stats`        | `days=7\|30\|90` (mặc định `30`)                                             | `200 { days: { date, done, open }[]; done; onTime; late; open: { overdue, today, upcoming, noDeadline } }` |

Quy tắc:

- Dự kiến là số nguyên 1–1440 phút hoặc `null`. Việc cũ thiếu dữ liệu có dự kiến `null` và 0 giây đã làm. Kỳ tiếp theo giữ dự kiến và bắt đầu từ 0 giây. Ghi giờ cộng dồn cả khi đã hoàn thành, không tăng `revision`. Việc đã xóa hoặc không tồn tại trả `404`.
- `today` và `summary.items` chỉ lấy việc chưa xong đến hạn hôm nay. `expired` lấy việc chưa xong đã hết hạn, hạn mới nhất trước. `open` lấy việc chưa xong chưa hết hạn, kể cả việc không hạn.
- `today`, `open` và `summary.items` ưu tiên việc có hạn, hạn sớm, có thứ tự, thứ tự nhỏ, quan trọng, rồi mới tạo. PUT đưa các việc chưa xong hôm nay lên đầu theo thứ tự gửi, bỏ qua ID ngoài danh sách, giữ thứ tự phần còn lại và không tăng `revision`. Kỳ mới kế thừa thứ tự.
- `done` xếp theo `completedAt` giảm dần. `stats`: `done` theo ngày tick xong, `open` theo ngày đến hạn của việc còn mở; `open` tổng tính mọi việc chưa xong. Trong `summary`, `today` đếm riêng việc có hạn đúng hôm nay và `overdue` đếm riêng việc quá hạn.
- Việc lặp lại (`daily` / `weekly` / `monthly`) bắt buộc có `deadline`; thiếu hạn trả `400 DEADLINE_REQUIRED`.
- Trước khi đọc danh sách, tổng quan hoặc thống kê, việc lặp hết hạn chưa có kỳ sau được tạo kỳ tiếp theo một lần, kể cả khi bỏ nhiều kỳ. Xóa kỳ sau không tạo lại. Khi hoàn thành việc lặp chưa có kỳ sau, hệ thống sinh đúng **một** việc kế tiếp có hạn là kỳ đầu tiên vừa sau hạn cũ vừa không sớm hơn hôm nay (lặp tháng giữ ngày neo `anchorDay`: `31/01 → 28/02 → 31/03`). Bấm hoàn thành lặp lại hoặc mở lại rồi hoàn thành lần nữa không sinh trùng (`next: null`).
- `complete` trên việc đã xong và `reopen` trên việc đang mở kiểm tra trạng thái trước `revision` và trả nguyên trạng thái. Sai `revision` ở các thao tác ghi khác trả `409 TODO_CHANGED`.
