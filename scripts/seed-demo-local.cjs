/* Seeds one local demo account using only the simplified API. Never resets existing accounts or data. */
const assert = require("node:assert/strict");

const BASE = "http://127.0.0.1:4000/api";
const DEMO_EMAIL = "minh.demo@mamchung.test";
const DEMO_NAME = "Minh · dữ liệu demo";
const PASSWORD = "DemoMam2026!";

const parsedBase = new URL(BASE);
assert.ok(
  parsedBase.hostname === "127.0.0.1" || parsedBase.hostname === "localhost",
  "Seed demo chỉ được phép gọi địa chỉ loopback local.",
);

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const shift = (days) =>
  new Date(Date.parse(today + "T00:00:00Z") + days * 86400000)
    .toISOString()
    .slice(0, 10);

async function request(token, method, url, body) {
  const response = await fetch(BASE + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw Object.assign(
      new Error(
        `${url} ${response.status} ${data?.error?.message ?? "Lỗi API"}`,
      ),
      { status: response.status, code: data?.error?.code },
    );
  }
  return data;
}

async function ensureDemoAccount() {
  try {
    return await request(null, "POST", "/auth/login", {
      email: DEMO_EMAIL,
      password: PASSWORD,
    });
  } catch (error) {
    if (error.status !== 401) throw error;
    try {
      return await request(null, "POST", "/auth/register", {
        email: DEMO_EMAIL,
        name: DEMO_NAME,
        password: PASSWORD,
      });
    } catch (registerError) {
      if (registerError.status === 409) {
        throw new Error(
          "Tài khoản demo đã tồn tại với mật khẩu khác; không ghi đè.",
        );
      }
      if (registerError.status === 403) {
        throw new Error(
          "Đăng ký đang đóng (REGISTRATION_OPEN=false); hãy mở đăng ký khi tạo tài khoản demo local.",
        );
      }
      throw registerError;
    }
  }
}

async function seed() {
  const health = await request(null, "GET", "/health");
  assert.equal(health.status, "ok");
  assert.equal(
    health.development,
    true,
    "Chỉ tạo dữ liệu demo trên API development local.",
  );

  const session = await ensureDemoAccount();
  assert.equal(
    session.user.name,
    DEMO_NAME,
    "Không sửa tài khoản khác trùng email demo.",
  );

  const call = (method, url, body) =>
    request(session.accessToken, method, url, body);
  const list = async (url) => (await call("GET", url)).items;

  // 1. Ledger entries
  const categories = await list("/ledger/categories");
  const findCategory = (type, name) =>
    categories.find((c) => c.isSystem && c.type === type && c.name === name);

  const salary = findCategory("income", "Lương");
  const food = findCategory("expense", "Ăn uống");
  const transport = findCategory("expense", "Di chuyển");
  const bills = findCategory("expense", "Hóa đơn");
  assert(salary && food && transport && bills, "Thiếu danh mục sổ mặc định.");

  for (const [note, type, amount, categoryId, entryDate] of [
    ["Demo · Lương tháng này", "income", 15000000, salary.id, shift(-5)],
    ["Demo · Đi chợ và bữa ăn", "expense", 1850000, food.id, shift(-3)],
    ["Demo · Xăng xe đi làm", "expense", 220000, transport.id, shift(-2)],
    ["Demo · Tiền điện nước", "expense", 780000, bills.id, shift(-1)],
    ["Demo · Cà phê sáng", "expense", 45000, food.id, today],
  ]) {
    const matches = await list(
      "/ledger/entries?limit=100&search=" + encodeURIComponent(note),
    );
    if (!matches.some((item) => item.note === note)) {
      await call("POST", "/ledger/entries", {
        type,
        amount,
        categoryId,
        date: entryDate,
        note,
      });
    }
  }

  // 2. Savings goal and contribution
  const goals = await list("/savings-goals");
  const goalName = "Demo · Quỹ dự phòng";
  const goal =
    goals.find((g) => g.name === goalName) ??
    (await call("POST", "/savings-goals", {
      name: goalName,
      targetAmount: 10000000,
      deadline: shift(180),
      notes: "Dành dụm chi tiêu khẩn cấp",
    }));

  const contributionNote = "Demo · Khoản góp đầu tiên";
  const contributions = await list(
    `/savings-goals/${goal.id}/contributions?limit=100`,
  );
  if (!contributions.some((c) => c.notes === contributionNote)) {
    await call("POST", `/savings-goals/${goal.id}/contributions`, {
      amount: 2500000,
      date: today,
      notes: contributionNote,
    });
  }

  // 3. Training: strength workouts, runs, and body weight
  const exercises = await list("/training/exercises");
  const bench = exercises.find((e) => e.name === "Bench Press");
  const squat = exercises.find((e) => e.name === "Squat");
  const pullup = exercises.find((e) => e.name === "Pull Up");
  assert(bench && squat && pullup, "Thiếu bài tập mặc định.");

  const history = await list("/training/history?limit=100");

  for (const workout of [
    {
      date: shift(-4),
      durationMinutes: 50,
      notes: "Demo · Buổi tạ thân trên",
      exercises: [
        {
          exerciseId: bench.id,
          sets: [
            { weight: 55, reps: 8 },
            { weight: 60, reps: 6 },
            { weight: 60, reps: 6 },
          ],
        },
        {
          exerciseId: pullup.id,
          sets: [
            { weight: 0, reps: 10 },
            { weight: 0, reps: 8 },
          ],
        },
      ],
    },
    {
      date: shift(-1),
      durationMinutes: 55,
      notes: "Demo · Buổi tạ thân dưới và ngực",
      exercises: [
        {
          exerciseId: squat.id,
          sets: [
            { weight: 75, reps: 8 },
            { weight: 80, reps: 6 },
            { weight: 85, reps: 5 },
          ],
        },
        {
          exerciseId: bench.id,
          sets: [
            { weight: 60, reps: 8 },
            { weight: 62.5, reps: 6 },
          ],
        },
      ],
    },
  ]) {
    if (
      !history.some((h) => h.kind === "strength" && h.notes === workout.notes)
    ) {
      await call("POST", "/training/workouts", workout);
    }
  }

  for (const run of [
    {
      date: shift(-3),
      distanceKm: 5,
      durationSeconds: 1560,
      notes: "Demo · Chạy bộ buổi sáng",
    },
    {
      date: today,
      distanceKm: 6.5,
      durationSeconds: 1950,
      notes: "Demo · Chạy bền công viên",
    },
  ]) {
    if (!history.some((h) => h.kind === "run" && h.notes === run.notes)) {
      await call("POST", "/training/runs", run);
    }
  }

  const weights = await list("/training/body-weight?range=all");
  // Weights carry no demo label, so only fill an empty list: running again on
  // another day must not add new points.
  if (!weights.length) {
    await call("PUT", `/training/body-weight/${shift(-7)}`, { weight: 66.2 });
    await call("PUT", `/training/body-weight/${today}`, { weight: 65.8 });
  }

  // 4. Todos (check both open and done views so completed demo items are not recreated)
  const [openTodos, doneTodos] = await Promise.all([
    list("/todos?view=open&limit=100"),
    list("/todos?view=done&limit=100"),
  ]);
  const existingTitles = new Set(
    [...openTodos, ...doneTodos].map((item) => item.title),
  );

  for (const todo of [
    {
      title: "Demo · Đọc sách 30 phút",
      deadline: today,
      important: false,
      recurrence: "daily",
    },
    {
      title: "Demo · Tổng kết chi tiêu cuối tháng",
      deadline: today,
      important: true,
      recurrence: "monthly",
    },
    {
      title: "Demo · Dọn lại góc làm việc",
      deadline: shift(-1),
      important: false,
      recurrence: "none",
    },
  ]) {
    if (!existingTitles.has(todo.title)) {
      await call("POST", "/todos", todo);
    }
  }

  await call("POST", "/auth/logout");
  console.log(`Demo đã sẵn sàng: ${DEMO_EMAIL} · mật khẩu ${PASSWORD}`);
  console.log(
    "Dữ liệu hoàn toàn giả trên một tài khoản demo. Chạy lại giữ nguyên các mục đã có, không nhân đôi.",
  );
}

seed().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
