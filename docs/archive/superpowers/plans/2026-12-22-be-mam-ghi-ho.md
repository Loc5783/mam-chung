# Bé Mầm ghi hộ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tapping Bé Mầm opens a panel where one typed sentence becomes editable cards (expense, income, to-do, weight) that are saved only when the user presses Lưu.

**Architecture:** A new API module `mascot` exposes `POST /api/mascot/parse`. Its service loads the user's categories and today's date, asks a `SentenceReader` port to read the sentence, then checks every item. The Claude adapter behind the port calls `claude-opus-5-5` with structured outputs. The web panel shows the items as cards and saves them through the existing endpoints.

**Tech Stack:** Express 4, Mongoose 8, zod 3, `@anthropic-ai/sdk` 1.24.0 (already installed in `apps/api`), jest + supertest + mongodb-memory-server; React 18, TanStack Query 5, Vitest + Testing Library.

**Spec:** `docs/archive/superpowers/specs/2026-12-22-be-mam-ghi-ho-design.md`

## Global Constraints

- Model `claude-opus-5-5`, `output_config.effort: "low"`, `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`. No `thinking`, `temperature` or prefill.
- At most 30 reads per user per day, by the user's timezone. The counter lives in memory. Only a read that reached Claude and got an answer counts.
- The sentence is trimmed, 1–500 characters.
- Only the sentence, the category names and today's date go to Anthropic.
- Claude credentials stay on the server (SDK defaults: `ANTHROPIC_API_KEY` or the `ant auth login` profile). Nothing reads or writes `.env`.
- Nothing is written until the user presses Lưu, and saving uses only `POST /ledger/entries`, `POST /todos`, `PUT /training/body-weight/:date`.
- Tests and docs hold no real data of the user.
- Error codes and statuses: `AI_NOT_CONNECTED` 503, `AI_NO_CREDIT` 503, `AI_BUSY` 503, `AI_OFFLINE` 503, `AI_FAILED` 502, `AI_DAILY_LIMIT` 429.

## Review Focus

- Vietnamese shorthand ("2tr5", "1 củ", "hôm qua", "thứ 6") against the real model: only a connected account shows it. The fake server in Task 4 checks the plumbing, not the reading.
- A system category and a user category with the same name: the name goes to Claude once and maps to the first category in list order (test in Task 1).
- Pressing Ghi or Lưu twice while busy: the buttons are disabled while their request runs (test in Task 3).
- The connection drops halfway through Lưu: the saved cards are gone, their data refreshes, the rest stay with the error (test in Task 3).
- Claude slower than the web's 60 s wait: the web shows its timeout message; the server still counts the read. Accepted.

---

### Task 1: The mascot module, with a reader port

**Files:**

- Create: `apps/api/src/modules/mascot/types.ts`, `schemas.ts`, `mascot.service.ts`, `controller.ts`, `routes.ts`, `index.ts`
- Modify: `apps/api/src/app.ts` (mount after the todos router: `app.use("/api", createMascotRouter());`)
- Test: `apps/api/src/modules/mascot/tests/mascot.test.ts`

**Interfaces:**

- Produces (`types.ts`):

```ts
export type ReaderInput = {
  text: string;
  today: string; // yyyy-MM-dd in the user's timezone
  expense: string[]; // category names, no repeats, in list order
  income: string[];
};
export interface SentenceReader {
  /** The items Claude found, unchecked; [] when Claude declines. Throws AppError AI_* on failure. */
  read(input: ReaderInput): Promise<unknown[]>;
}
export type ParsedItem =
  | {
      kind: "expense" | "income";
      amount: number;
      categoryId: string;
      date: string;
      note: string;
    }
  | {
      kind: "todo";
      title: string;
      deadline: string | null;
      important: boolean;
    }
  | { kind: "weight"; kg: number; date: string };
```

- Produces: `class MascotService { constructor(reader: SentenceReader, categories: CategoryRepository, users: UserAccess, transactions: TransactionRunner, clock: Clock); parse(userId: string, body: unknown): Promise<{ items: ParsedItem[] }> }` and `export const DAILY_LIMIT = 30`.
- Produces: `createMascotRouter(): Router` in `index.ts`. In this task it wires a placeholder reader that throws `new AppError(503, "AI_NOT_CONNECTED", …)`; Task 2 replaces it with `ClaudeReader`.
- Consumes: `CategoryRepository.list(userId, session)` (`modules/ledger/types.ts`), `MongoCategoryRepository` (`modules/ledger/category.repository.ts`), `mongoUserAccess.read`, `mongoTransactions`, `systemClock`, `todayInZone` (`utils/calendar.ts`), `validDateOnly` (`utils/dates.ts`), `money` (`core/schemas.ts`).

Rules the service follows:

- Body schema: `z.object({ text: z.string().trim().min(1).max(500) }).strict()`. It is parsed before anything else, so a bad body never reaches the reader.
- Read the user and categories inside `transactions.run`, compute today, and return from the transaction before calling the reader.
- Limit: a `Map<userId, { day, count }>`. When `count >= 30` for today, throw `AppError(429, "AI_DAILY_LIMIT", "Hôm nay Bé Mầm đã ghi hộ 30 lần rồi. Mai mình ghi tiếp nhé.")`. Count before the call, and give the count back if the reader throws.
- Checking each raw item, in order, dropping any that fails:
  - expense or income: `amount` passes `money`; `category` names a category of the same type (first in list order); `date` that fails `validDateOnly` becomes today; `note` is trimmed, cut to 1200 characters, `null` becomes `""`.
  - todo: `title` trimmed, 1–200 characters; `deadline` that fails `validDateOnly` becomes `null`; `important` must be a boolean.
  - weight: `kg` a number, `0 < kg <= 500`; bad `date` becomes today.
  - anything else is dropped.

- [ ] **Step 1: Write the failing tests** in `mascot.test.ts`, set up like `modules/todos/tests/todos.test.ts` (env vars before imports, `MongoMemoryReplSet`, `User`, `RefreshToken`, `LedgerCategory` models, a mutable clock at `2026-12-21T18:00:00.000Z`, which is 22/12 in Asia/Ho_Chi_Minh). Seed user A's expense categories "Ăn uống" and "Cà phê", income "Lương", a system expense category also named "Ăn uống" created after A's, and user B's expense "Riêng". A `FakeReader` records each `ReaderInput` and returns its `reply` (or throws it).

```ts
it("gửi câu đã cắt khoảng trắng, ngày hôm nay theo múi giờ và tên danh mục", async () => {
  await service.parse(userA, { text: "  ăn trưa 45k  " });
  expect(reader.inputs).toEqual([
    {
      text: "ăn trưa 45k",
      today: "2026-12-22",
      expense: ["Ăn uống", "Cà phê"],
      income: ["Lương"],
    },
  ]);
});
it("đổi tên danh mục thành mã và giữ các mục hợp lệ", async () => {
  reader.reply = [
    {
      kind: "expense",
      amount: 45000,
      category: "Ăn uống",
      date: "2026-12-22",
      note: " ăn trưa ",
    },
    {
      kind: "income",
      amount: 10000000,
      category: "Lương",
      date: "2026-12-21",
      note: null,
    },
    {
      kind: "todo",
      title: " Mua sữa ",
      deadline: "2026-12-23",
      important: false,
    },
    { kind: "weight", kg: 68.5, date: "2026-12-22" },
  ];
  expect((await service.parse(userA, { text: "x" })).items).toEqual([
    {
      kind: "expense",
      amount: 45000,
      categoryId: foodA,
      date: "2026-12-22",
      note: "ăn trưa",
    },
    {
      kind: "income",
      amount: 10000000,
      categoryId: salaryA,
      date: "2026-12-21",
      note: "",
    },
    {
      kind: "todo",
      title: "Mua sữa",
      deadline: "2026-12-23",
      important: false,
    },
    { kind: "weight", kg: 68.5, date: "2026-12-22" },
  ]);
});
it("bỏ mục sai, ngày sai thành hôm nay, hạn sai thành không hạn", async () => {
  reader.reply = [
    {
      kind: "expense",
      amount: 30000,
      category: "Xăng",
      date: "2026-12-22",
      note: null,
    },
    {
      kind: "income",
      amount: 30000,
      category: "Ăn uống",
      date: "2026-12-22",
      note: null,
    },
    {
      kind: "expense",
      amount: 0,
      category: "Cà phê",
      date: "2026-12-22",
      note: null,
    },
    {
      kind: "expense",
      amount: 1.5,
      category: "Cà phê",
      date: "2026-12-22",
      note: null,
    },
    { kind: "weight", kg: 0, date: "2026-12-22" },
    { kind: "weight", kg: 600, date: "2026-12-22" },
    { kind: "todo", title: "   ", deadline: null, important: false },
    { kind: "todo", title: "a".repeat(201), deadline: null, important: false },
    { kind: "run", km: 5 },
    "x",
    {
      kind: "expense",
      amount: 20000,
      category: "Cà phê",
      date: "2026-02-30",
      note: "cà phê",
    },
    { kind: "todo", title: "Gọi mẹ", deadline: "mai", important: true },
  ];
  expect((await service.parse(userA, { text: "x" })).items).toEqual([
    {
      kind: "expense",
      amount: 20000,
      categoryId: coffeeA,
      date: "2026-12-22",
      note: "cà phê",
    },
    { kind: "todo", title: "Gọi mẹ", deadline: null, important: true },
  ]);
});
it("mỗi ngày ghi hộ tối đa 30 lần, lần Claude lỗi không bị tính, sang ngày mới được ghi lại", async () => {
  reader.fails = 1; // the first read throws AppError(503, "AI_BUSY", …)
  await expect(service.parse(userA, { text: "x" })).rejects.toMatchObject({
    code: "AI_BUSY",
  });
  for (let i = 0; i < 30; i++) await service.parse(userA, { text: "x" });
  await expect(service.parse(userA, { text: "x" })).rejects.toMatchObject({
    status: 429,
    code: "AI_DAILY_LIMIT",
  });
  expect(reader.inputs).toHaveLength(31);
  currentNow = new Date("2026-12-22T18:00:00.000Z");
  await expect(service.parse(userA, { text: "x" })).resolves.toEqual({
    items: [],
  });
});
it("câu rỗng hoặc dài quá 500 ký tự bị từ chối và không gọi Claude", async () => {
  await expect(service.parse(userA, { text: "   " })).rejects.toBeInstanceOf(
    ZodError,
  );
  await expect(
    service.parse(userA, { text: "a".repeat(501) }),
  ).rejects.toBeInstanceOf(ZodError);
  expect(reader.inputs).toHaveLength(0);
});
it("đường ghi hộ cần đăng nhập và kiểm tra câu", async () => {
  const app = createApp();
  expect(
    (await request(app).post("/api/mascot/parse").send({ text: "x" })).status,
  ).toBe(401);
  const bad = await request(app)
    .post("/api/mascot/parse")
    .set("Authorization", `Bearer ${tokenA}`)
    .send({ text: "" });
  expect(bad.status).toBe(400);
  expect(bad.body.error.code).toBe("VALIDATION_ERROR");
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @mam-chung/api -- src/modules/mascot --coverage=false`
Expected: FAIL, `Cannot find module '../mascot.service'`.

- [ ] **Step 3: Implement** the files listed above. The controller follows `todos/controller.ts` (`parse = async (req, res) => res.json(await this.mascot.parse(req.user!.id, req.body))`); the routes follow `todos/routes.ts` (`router.use("/mascot", auth)`, `router.post("/mascot/parse", asyncHandler(controller.parse))`).

- [ ] **Step 4: Run them to see them pass**

Run: `npm test -w @mam-chung/api -- src/modules/mascot --coverage=false`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/mascot apps/api/src/app.ts
git commit -m "feat(api): Bé Mầm reads a sentence into entries to confirm"
```

### Task 2: The Claude reader

**Files:**

- Create: `apps/api/src/modules/mascot/claude.reader.ts`
- Modify: `apps/api/src/modules/mascot/index.ts` (wire `new ClaudeReader(new Anthropic({ timeout: 25_000, maxRetries: 1 }))`), `apps/api/package.json` and `package-lock.json` (the SDK, already installed)
- Test: `apps/api/src/modules/mascot/tests/claude.reader.test.ts`

**Interfaces:**

- Consumes: `SentenceReader`, `ReaderInput` (Task 1).
- Produces: `class ClaudeReader implements SentenceReader { constructor(client: Anthropic) }`, `outputSchema(expense: string[], income: string[]): Record<string, unknown>`, `instructions(input: Omit<ReaderInput, "text">): string`, `aiError(error: unknown): unknown`.

The request, with `client.beta.messages.create`:

```ts
{
  model: "claude-opus-5-5",
  max_tokens: 4096,
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
  output_config: { effort: "low", format: { type: "json_schema", schema: outputSchema(input.expense, input.income) } },
  system: instructions(input),
  messages: [{ role: "user", content: input.text }],
}
```

`outputSchema` returns `{ type: "object", properties: { items: { type: "array", items: { anyOf: kinds } } }, required: ["items"], additionalProperties: false }`. `kinds` holds, in this order, the expense object (only when `expense` is not empty), the income object (only when `income` is not empty), the todo object and the weight object. Every property is required, and `additionalProperties` is `false` on each object.

- expense or income: `kind` (`const`), `amount` (integer), `category` (`enum` of the names), `date` (string, `format: "date"`), `note` (`["string", "null"]`).
- todo: `kind`, `title` (string), `deadline` (`["string", "null"]`, `format: "date"`), `important` (boolean).
- weight: `kind`, `kg` (number), `date`.

`instructions` returns this text with the values filled in (`{weekday}` is the English day name of `today`, and a line with no names is left out):

```
You read one sentence that the owner of a personal Vietnamese money and habits book typed, and turn it into entries for the book.

Entry kinds:
- expense: money the owner spent. income: money the owner received. amount is a whole number of Vietnamese đồng. Read Vietnamese shorthand: "45k", "45 nghìn" and "45 ngàn" are 45000; "1tr", "1 triệu" and "1 củ" are 1000000; "2tr5" is 2500000; "1 lít" is 100000. category is the closest of the names listed for that kind. note is a few words from the sentence that say what the money was for, without the amount, or null.
- todo: something the owner plans to do. title is a short task in the owner's words, starting with a capital letter. deadline is the day it is due, or null when the sentence names no day. important is true only when the sentence says it is important or urgent, such as "quan trọng" or "gấp".
- weight: the owner's own body weight in kilograms, such as "cân 68,5kg" or "nặng 70 ký". The weight of something bought is not this kind.

Dates are YYYY-MM-DD. Today is {today}, a {weekday}. In Vietnamese, "thứ 2" is Monday through "thứ 7", Saturday, and "chủ nhật" is Sunday. Work out "hôm nay", "hôm qua", "mai", "ngày kia" and weekday names from today. An expense, income or weight with no day in the sentence is today.

Make one entry for each thing the sentence mentions, in the order it mentions them. Never invent an amount: money with no amount is not an entry. Leave out anything that is none of these kinds. If nothing fits, return an empty list.

Expense categories: {expense names joined by ", "}
Income categories: {income names joined by ", "}
```

Reading the response: `stop_reason === "refusal"` returns `[]`; any other `stop_reason` than `"end_turn"` throws `AI_FAILED`; otherwise `JSON.parse` the last `text` block and return its `items` array (anything else throws `AI_FAILED`).

`aiError` maps Anthropic SDK errors (checked in this order) and returns any other error unchanged:

| SDK error                                                                                                                                       | AppError               | Message                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------- |
| `CredentialsError`                                                                                                                              | 503 `AI_NOT_CONNECTED` | Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.                          |
| `PaymentRequiredError`, `EnforcedSpendLimitReachedError`, `ContractSpendLimitReachedError`, or any `APIError` whose `type` is `"billing_error"` | 503 `AI_NO_CREDIT`     | Tài khoản Claude đã hết tiền hoặc chạm hạn mức chi. Bạn xem lại trong Claude Console nhé. |
| `AuthenticationError`, `PermissionDeniedError`                                                                                                  | 503 `AI_NOT_CONNECTED` | (as above)                                                                                |
| `RateLimitError`, `OverloadedError`, `APIConnectionTimeoutError`                                                                                | 503 `AI_BUSY`          | Claude đang bận. Bạn thử lại sau ít phút nhé.                                             |
| `APIConnectionError`                                                                                                                            | 503 `AI_OFFLINE`       | Máy chủ không kết nối được tới Claude. Bạn kiểm tra mạng rồi thử lại nhé.                 |
| any other `AnthropicError`                                                                                                                      | 502 `AI_FAILED`        | Bé Mầm chưa đọc được câu này. Bạn thử lại nhé.                                            |

`read` logs each SDK error with `logger.warn({ name, status, type, requestId }, …)` before mapping it; it never logs the sentence.

- [ ] **Step 1: Write the failing tests.** The client is `new Anthropic({ apiKey: "test-key", maxRetries: 0, fetch })`, where the fake `fetch` records each request and answers with a queued `Response`.

```ts
it("gọi Opus 5.5 với effort thấp, fallback mặc định và khuôn theo danh mục", async () => {
  answer({
    stop_reason: "end_turn",
    content: [
      {
        type: "text",
        text: '{"items":[{"kind":"todo","title":"Mua sữa","deadline":null,"important":false}]}',
      },
    ],
  });
  expect(await reader.read(input)).toEqual([
    { kind: "todo", title: "Mua sữa", deadline: null, important: false },
  ]);
  const body = JSON.parse(String(calls[0].init.body));
  expect(body).toMatchObject({
    model: "claude-opus-5-5",
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema" } },
    messages: [{ role: "user", content: "ăn trưa 45k" }],
  });
  expect(new Headers(calls[0].init.headers).get("anthropic-beta")).toContain(
    "server-side-fallback-2026-07-01",
  );
  expect(body.system).toContain("Today is 2026-12-22, a Tuesday.");
  expect(body.system).toContain("Expense categories: Ăn uống, Cà phê");
  expect(
    body.output_config.format.schema.properties.items.items.anyOf[0].properties
      .category.enum,
  ).toEqual(["Ăn uống", "Cà phê"]);
});
it("không có danh mục chi thì khuôn và lời dặn không có khoản chi", () => {
  const kinds = outputSchema([], ["Lương"]).properties.items.items.anyOf.map(
    (k) => k.properties.kind.const,
  );
  expect(kinds).toEqual(["income", "todo", "weight"]);
  expect(
    instructions({ today: "2026-12-22", expense: [], income: ["Lương"] }),
  ).not.toContain("Expense categories");
});
it("đọc khối chữ cuối cùng", async () => {
  answer({
    stop_reason: "end_turn",
    content: [
      { type: "text", text: '{"items":[' },
      { type: "text", text: '{"items":[]}' },
    ],
  });
  expect(await reader.read(input)).toEqual([]);
});
it("Claude từ chối thì không có mục nào", async () => {
  answer({ stop_reason: "refusal", content: [] });
  expect(await reader.read(input)).toEqual([]);
});
it("câu trả lời bị cắt thì báo lỗi", async () => {
  answer({
    stop_reason: "max_tokens",
    content: [{ type: "text", text: '{"items":[' }],
  });
  await expect(reader.read(input)).rejects.toMatchObject({
    status: 502,
    code: "AI_FAILED",
  });
});
it.each([
  [401, "authentication_error", undefined, "AI_NOT_CONNECTED"],
  [403, "permission_error", undefined, "AI_NOT_CONNECTED"],
  [402, "billing_error", undefined, "AI_NO_CREDIT"],
  [429, "rate_limit_error", "enforced_spend_limit_reached", "AI_NO_CREDIT"],
  [429, "rate_limit_error", undefined, "AI_BUSY"],
  [529, "overloaded_error", undefined, "AI_BUSY"],
  [500, "api_error", undefined, "AI_FAILED"],
])("lỗi %i %s đổi thành %s", async (status, type, errorCode, code) => {
  fail(status, type, errorCode);
  await expect(reader.read(input)).rejects.toMatchObject({ code });
});
it("mất mạng, quá giờ, chưa đăng nhập và lỗi khác", async () => {
  offline();
  await expect(reader.read(input)).rejects.toMatchObject({
    code: "AI_OFFLINE",
  });
  expect(aiError(new Anthropic.APIConnectionTimeoutError())).toMatchObject({
    code: "AI_BUSY",
  });
  expect(aiError(new Anthropic.CredentialsError("none"))).toMatchObject({
    code: "AI_NOT_CONNECTED",
  });
  const bug = new TypeError("bug");
  expect(aiError(bug)).toBe(bug);
});
```

`input` is `{ text: "ăn trưa 45k", today: "2026-12-22", expense: ["Ăn uống", "Cà phê"], income: ["Lương"] }`. `answer(message)` queues a 200 reply with `id`, `type: "message"`, `role: "assistant"`, `model`, `stop_sequence: null` and `usage` filled in. `fail` queues `{ type: "error", error: { type, message: "x", details } }`, where `details` is `{ error_code }` when one is given. `offline` makes the next `fetch` throw `new TypeError("fetch failed")`.

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @mam-chung/api -- src/modules/mascot/tests/claude.reader --coverage=false`
Expected: FAIL, `Cannot find module '../claude.reader'`.

- [ ] **Step 3: Implement `claude.reader.ts`** and wire it in `index.ts`.

- [ ] **Step 4: Run the whole API suite**

Run: `npm test -w @mam-chung/api` then `npm run lint -w @mam-chung/api`
Expected: all suites PASS, coverage thresholds met, lint clean.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/mascot apps/api/package.json package-lock.json
git commit -m "feat(api): read Bé Mầm sentences with Claude Opus 5.5"
```

### Task 3: The panel on the home page

**Files:**

- Create: `apps/web/src/features/home/helper.ts`, `apps/web/src/features/home/Helper.tsx`
- Modify: `apps/web/src/features/home/Mascot.tsx`, `apps/web/src/features/home/HomePage.tsx`, `apps/web/src/styles/app.css`
- Test: `apps/web/src/test/features.test.tsx` (new `describe("Bé Mầm ghi hộ")`)

**Interfaces:**

- Consumes: the `POST /mascot/parse` reply `{ items: ParsedItem[] }` (Task 1 types, copied into `helper.ts`).
- Produces (`helper.ts`):
  - `type Draft = ({ kind: "expense" | "income"; amount: number; categoryId: string; date: string; note: string } | { kind: "todo"; title: string; deadline: string; recurrence: Recurrence; important: boolean } | { kind: "weight"; kg: string; date: string }) & { id: number }`
  - `toDraft(item: ParsedItem, id: number): Draft` (`deadline: null` becomes `""`; `kg` becomes `formatNumber(kg)`; `recurrence: "none"`)
  - `problemOf(draft: Draft): string`, empty when the card can be saved: "Nhập số tiền.", "Chọn danh mục.", "Chọn ngày.", "Nhập tên việc.", "Nhập cân nặng từ 0 tới 500 kg."
  - `saveDraft(draft: Draft): Promise<unknown>` and `refreshOf(draft: Draft): string[]` (`ledgerData`, `todoData` or `trainingData`)
- Produces: `Mascot` gains `onTap?: () => void` and `expanded?: boolean` (`aria-expanded` on its button, title "Chạm vào Bé Mầm để nhờ ghi hộ"). `Helper({ onClose }: { onClose: () => void })`.

What the panel does (copy exact):

- `Card` with `aria-labelledby` its heading "Bé Mầm ghi hộ", a close `IconButton` labelled "Đóng khung ghi hộ", and the line "Gõ một câu, Bé Mầm điền sẵn. Bạn xem lại rồi bấm Lưu.". It sits in `section.hero` between the rings and `.quick`. Tapping Bé Mầm opens it, and a tap while it is open keeps it open.
- A form: input labelled "Câu muốn ghi" (`autoFocus`, `maxLength={500}`, placeholder "Ví dụ: ăn trưa 45k, mai mua sữa, cân 68,5kg") and a submit button "Ghi" ("Đang đọc…" and disabled while reading). Submitting calls `cheer("Để mình xem nào… ✍️")` and `apiClient.post("/mascot/parse", { text }, { timeout: 60_000 })`. The reply's items replace the cards.
- No items: "Mình chưa hiểu câu này. Bạn ghi kèm số tiền hoặc tên việc nhé, ví dụ "ăn trưa 45k"."
- Each card is a `role="group"` named by its heading: "Khoản chi", "Khoản thu", "Việc cần làm" or "Cân nặng", with an `IconButton` "Bỏ mục N".
  - expense or income: `Segmented` "Loại" with `entryTypes` (switching clears the category), "Số tiền (đ)" (`MoneyInput`), "Danh mục" (`select` with "Chọn danh mục" first, then the categories of that type), "Ngày", "Ghi chú".
  - todo: "Tên việc", "Hạn", `RecurrenceSelect` while there is a deadline, checkbox "Quan trọng".
  - weight: "Cân nặng (kg)" (`inputMode="decimal"`), "Ngày" (`max` today).
- `FormActions` with `submit` "Lưu N mục". Lưu first checks every card and shows "Mục N: <problem>" for the first bad one. Then it saves the cards one by one, and each card leaves when it is saved. It stops at the first error, which `ErrorText` shows. At the end it invalidates the refresh groups of the saved cards. When all are saved: `play("pop")`, `burstAt(the card, 12)`, `cheer("Xong! Đã ghi N mục ✨")`, and the input is cleared. Hủy removes all cards and keeps the input.

- [ ] **Step 1: Write the failing tests.** `post` answers `/mascot/parse` with `{ data: { items } }` where `items` is an expense `{ amount: 45000, categoryId: "food", date: today, note: "ăn trưa" }`, a todo `{ title: "Mua sữa", deadline: shiftDay(today, 1), important: false }` and a weight `{ kg: 68.5, date: today }`.

```ts
it("chạm Bé Mầm mở khung ghi hộ, chạm lần nữa vẫn mở, nút đóng thì đóng", …);
// region "Bé Mầm ghi hộ" appears; "Câu muốn ghi" has focus; second tap keeps it; "Đóng khung ghi hộ" removes it.
it("đọc câu thành thẻ, sửa rồi lưu đúng chỗ", …);
// post called with ("/mascot/parse", { text: "ăn trưa 45k, mai mua sữa, cân 68,5kg" }, { timeout: 60000 });
// group "Khoản chi": "Số tiền (đ)" "45.000", "Danh mục" "food", "Ghi chú" "ăn trưa"; group "Cân nặng": "68,5";
// change the amount to 50000, click "Lưu 3 mục";
// post("/ledger/entries", { type: "expense", amount: 50000, categoryId: "food", date: today, note: "ăn trưa" });
// post("/todos", { title: "Mua sữa", deadline: shiftDay(today, 1), important: false, recurrence: "none" });
// put(`/training/body-weight/${today}`, { weight: 68.5 });
// no group left; "Xong! Đã ghi 3 mục ✨" shown; "Câu muốn ghi" empty.
it("lưu lỗi thì dừng, giữ các thẻ chưa lưu", …);
// post("/todos") rejects fail(500, "INTERNAL_ERROR", "Có lỗi xảy ra, vui lòng thử lại.");
// after Lưu: "Khoản chi" gone, "Việc cần làm" and "Cân nặng" stay, alert shows the message, put not called.
it("thẻ thiếu số tiền thì chưa lưu", …);
// clear "Số tiền (đ)", click Lưu: alert "Mục 1: Nhập số tiền.", no post to "/ledger/entries".
it("bỏ thẻ, hủy và câu chưa hiểu", …);
// "Bỏ mục 1" leaves "Lưu 2 mục"; "Hủy" leaves no group and keeps the input; a reply of [] shows the not-understood line.
it("báo rõ khi chưa nối Claude và khóa nút Ghi khi đang đọc", …);
// a pending parse makes "Đang đọc…" disabled; a rejection fail(503, "AI_NOT_CONNECTED", "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.") shows that alert.
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @mam-chung/web -- -t "Bé Mầm ghi hộ"`
Expected: FAIL, the region "Bé Mầm ghi hộ" is not found.

- [ ] **Step 3: Implement** `helper.ts`, `Helper.tsx`, the `Mascot` props, the `HomePage` state (`const [helper, setHelper] = useState(false)`), and the styles (`.helper`, `.helper-ask`, `.draft`, `.draft-head`) in the existing look.

- [ ] **Step 4: Run the web checks**

Run: `npm test -w @mam-chung/web`, `npx tsc --noEmit -p apps/web`, `npx eslint apps/web/src`
Expected: all PASS, no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(web): Bé Mầm panel turns a sentence into cards to save"
```

### Task 4: Check it running

- [ ] **Step 1:** In the scratchpad, run a fake Anthropic server that answers `POST /v1/messages` with items built from the sentence. Restart the demo (5190) with `ANTHROPIC_BASE_URL` pointing at it and a dummy `ANTHROPIC_API_KEY`, and fill it with demo data again.
      Expected: the fake server receives `model: "claude-opus-5-5"`, `fallbacks: "default"` and the beta header.
- [ ] **Step 2:** On the demo, at desktop and phone sizes: tap Bé Mầm, type a sentence, check the cards, save, and check that the rings and the Sổ, Việc cần làm and Số đo pages show the new data.
      Expected: no console errors, no overflow at 375 px.
- [ ] **Step 3:** Restart the real app (5180) so the API has the new route. Tap Bé Mầm, type a sentence, press Ghi.
      Expected: the panel shows "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được." and nothing is saved.
- [ ] **Step 4:** Run `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npm run check:pwa`.
      Expected: all PASS.
