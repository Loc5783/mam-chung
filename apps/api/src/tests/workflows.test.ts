process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET =
  "workflow-test-secret-longer-than-thirty-two-characters";

import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../app";
import { seedLedgerCategories } from "../modules/ledger/seed";
import { seedTrainingExercises } from "../modules/training/seed";

type Actor = { accessToken: string; user: { id: string; name: string } };

let db: MongoMemoryReplSet;
let app: ReturnType<typeof createApp>;
let sequence = 0;

const password = "Workflow2026!";
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const currentMonth = today.slice(0, 7);

function call(
  actor: Actor,
  method: "get" | "post" | "put" | "delete" | "patch",
  path: string,
  body?: Record<string, unknown>,
  expectedStatus = 200,
) {
  const req = request(app)
    [method]("/api" + path)
    .auth(actor.accessToken, { type: "bearer" });
  return (body === undefined ? req : req.send(body)).expect(expectedStatus);
}

async function registerPair(): Promise<[Actor, Actor]> {
  sequence++;
  const first = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Minh",
      email: `workflow-${sequence}-a@example.test`,
      password,
    })
    .expect(201);
  const second = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Lan",
      email: `workflow-${sequence}-b@example.test`,
      password,
    })
    .expect(201);
  return [first.body as Actor, second.body as Actor];
}

jest.setTimeout(45000);

beforeAll(async () => {
  db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(db.getUri());
  await Promise.all(
    mongoose.modelNames().map((name) => mongoose.model(name).init()),
  );
  await seedLedgerCategories();
  await seedTrainingExercises();
}, 180000);

beforeEach(() => {
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

describe("Simplified end-to-end HTTP workflows", () => {
  it("flow 1: register -> record expense -> monthly summary -> report overview (isolated from second account)", async () => {
    const [owner, stranger] = await registerPair();

    const categoriesRes = await call(owner, "get", "/ledger/categories");
    const food = categoriesRes.body.items.find(
      (c: { name: string; type: string; isSystem: boolean }) =>
        c.isSystem && c.type === "expense" && c.name === "Ăn uống",
    );
    expect(food).toBeDefined();

    const createdEntry = (
      await call(
        owner,
        "post",
        "/ledger/entries",
        {
          type: "expense",
          amount: 45000,
          categoryId: food.id,
          date: today,
          note: "Phở bò buổi sáng",
        },
        201,
      )
    ).body;
    expect(createdEntry).toMatchObject({
      type: "expense",
      amount: 45000,
      date: today,
      categoryId: food.id,
      categoryName: "Ăn uống",
      note: "Phở bò buổi sáng",
    });

    const summary = (
      await call(owner, "get", `/ledger/summary?month=${currentMonth}`)
    ).body;
    expect(summary).toMatchObject({
      month: currentMonth,
      income: 0,
      expense: 45000,
      net: -45000,
    });
    expect(summary.byCategory).toEqual([
      expect.objectContaining({
        categoryId: food.id,
        name: "Ăn uống",
        type: "expense",
        amount: 45000,
      }),
    ]);

    const report = (
      await call(
        owner,
        "get",
        `/reports/overview?months=6&endMonth=${currentMonth}`,
      )
    ).body;
    expect(report.endMonth).toBe(currentMonth);
    expect(report.months).toHaveLength(6);
    expect(report.totalIncome).toBe(0);
    expect(report.totalExpense).toBe(45000);
    expect(report.months[5]).toEqual({
      month: currentMonth,
      income: 0,
      expense: 45000,
      net: -45000,
    });
    expect(report.categories).toEqual([
      expect.objectContaining({
        categoryId: food.id,
        name: "Ăn uống",
        amount: 45000,
      }),
    ]);

    // Second account sees none of owner's ledger entries, summary, or report data
    expect(
      (await call(stranger, "get", `/ledger/entries?month=${currentMonth}`))
        .body.total,
    ).toBe(0);
    expect(
      (await call(stranger, "get", `/ledger/summary?month=${currentMonth}`))
        .body,
    ).toMatchObject({
      month: currentMonth,
      income: 0,
      expense: 0,
      net: 0,
      byCategory: [],
    });
    expect(
      (
        await call(
          stranger,
          "get",
          `/reports/overview?months=6&endMonth=${currentMonth}`,
        )
      ).body,
    ).toMatchObject({
      totalIncome: 0,
      totalExpense: 0,
      categories: [],
    });
    await call(
      stranger,
      "patch",
      `/ledger/entries/${createdEntry.id}`,
      { amount: 90000 },
      404,
    );
    await call(
      stranger,
      "delete",
      `/ledger/entries/${createdEntry.id}`,
      undefined,
      404,
    );
  });

  it("flow 2: create savings goal -> contribute -> undo contribution (isolated from second account)", async () => {
    const [owner, stranger] = await registerPair();

    const goal = (
      await call(
        owner,
        "post",
        "/savings-goals",
        {
          name: "Quỹ khẩn cấp",
          targetAmount: 1000000,
          notes: "Dự phòng chi tiêu",
        },
        201,
      )
    ).body;
    expect(goal).toMatchObject({
      name: "Quỹ khẩn cấp",
      targetAmount: 1000000,
      savedAmount: 0,
      progress: 0,
    });

    const contributed = (
      await call(
        owner,
        "post",
        `/savings-goals/${goal.id}/contributions`,
        {
          amount: 250000,
          date: today,
          notes: "Góp lần đầu",
        },
        201,
      )
    ).body;
    expect(contributed.goal).toMatchObject({
      id: goal.id,
      savedAmount: 250000,
      progress: 25,
    });
    expect(contributed.contribution).toMatchObject({
      amount: 250000,
      date: today,
      notes: "Góp lần đầu",
    });

    const history = (
      await call(owner, "get", `/savings-goals/${goal.id}/contributions`)
    ).body;
    expect(history.total).toBe(1);

    // Second account cannot see, contribute to, undo, or modify owner's savings goal
    expect((await call(stranger, "get", "/savings-goals")).body.items).toEqual(
      [],
    );
    await call(
      stranger,
      "get",
      `/savings-goals/${goal.id}/contributions`,
      undefined,
      404,
    );
    await call(
      stranger,
      "delete",
      `/savings-goals/${goal.id}/contributions/${contributed.contribution.id}`,
      undefined,
      404,
    );
    await call(stranger, "delete", `/savings-goals/${goal.id}`, undefined, 404);

    // Owner undoes the contribution (returns updated goal with status 200)
    const undone = (
      await call(
        owner,
        "delete",
        `/savings-goals/${goal.id}/contributions/${contributed.contribution.id}`,
        undefined,
        200,
      )
    ).body;
    expect(undone).toMatchObject({
      id: goal.id,
      savedAmount: 0,
      progress: 0,
    });

    // Undoing a second time returns 404 and ledger remains untouched
    await call(
      owner,
      "delete",
      `/savings-goals/${goal.id}/contributions/${contributed.contribution.id}`,
      undefined,
      404,
    );
    expect((await call(owner, "get", "/ledger/entries")).body.total).toBe(0);
  });

  it("flow 3: save strength workout and run -> unified history -> strength and running progress (isolated from second account)", async () => {
    const [owner, stranger] = await registerPair();

    const exercises = (await call(owner, "get", "/training/exercises")).body
      .items as { id: string; name: string }[];
    const bench = exercises.find((e) => e.name === "Bench Press")!;
    const squat = exercises.find((e) => e.name === "Squat")!;
    expect(bench).toBeDefined();
    expect(squat).toBeDefined();

    const workout = (
      await call(
        owner,
        "post",
        "/training/workouts",
        {
          date: today,
          durationMinutes: 50,
          notes: "Buổi tạ toàn thân",
          exercises: [
            {
              exerciseId: bench.id,
              sets: [
                { weight: 60, reps: 8 },
                { weight: 65, reps: 5 },
              ],
            },
            {
              exerciseId: squat.id,
              sets: [{ weight: 80, reps: 6 }],
            },
          ],
        },
        201,
      )
    ).body;
    expect(workout.kind).toBe("strength");

    const run = (
      await call(
        owner,
        "post",
        "/training/runs",
        {
          date: today,
          distanceKm: 5,
          durationSeconds: 1500,
          notes: "Chạy bộ công viên",
        },
        201,
      )
    ).body;
    expect(run).toMatchObject({
      kind: "run",
      distanceKm: 5,
      durationSeconds: 1500,
      paceSecondsPerKm: 300,
    });

    const history = (await call(owner, "get", "/training/history")).body;
    expect(history.total).toBe(2);
    expect(history.items.map((x: { kind: string }) => x.kind).sort()).toEqual([
      "run",
      "strength",
    ]);

    const strengthProgress = (
      await call(
        owner,
        "get",
        `/training/progress/strength?exerciseId=${bench.id}`,
      )
    ).body;
    expect(strengthProgress).toEqual({
      exerciseId: bench.id,
      name: "Bench Press",
      // 65x5 is the heaviest set; 60x8 gives the higher estimate (76 kg)
      points: [{ date: today, weight: 65, reps: 5, e1rm: 76 }],
      record: { date: today, weight: 65, reps: 5 },
      bestE1rm: { date: today, weight: 60, reps: 8, e1rm: 76 },
    });

    const runningProgress = (
      await call(owner, "get", "/training/progress/running")
    ).body;
    expect(runningProgress).toMatchObject({
      points: [{ date: today, distanceKm: 5, paceSecondsPerKm: 300 }],
      totalRuns: 1,
      totalDistanceKm: 5,
    });
    expect(runningProgress.longest.id).toBe(run.id);

    // Second account sees empty history/progress/summary and gets 404 on owner's sessions
    expect((await call(stranger, "get", "/training/history")).body.total).toBe(
      0,
    );
    expect((await call(stranger, "get", "/training/summary")).body).toEqual({
      sessionsThisWeek: 0,
      last: null,
    });
    expect(
      (
        await call(
          stranger,
          "get",
          `/training/progress/strength?exerciseId=${bench.id}`,
        )
      ).body,
    ).toEqual({
      exerciseId: bench.id,
      name: "Bench Press",
      points: [],
      record: null,
      bestE1rm: null,
    });
    expect(
      (await call(stranger, "get", "/training/progress/running")).body,
    ).toEqual({
      points: [],
      longest: null,
      totalRuns: 0,
      totalDistanceKm: 0,
    });
    await call(
      stranger,
      "get",
      `/training/workouts/${workout.id}`,
      undefined,
      404,
    );
    await call(
      stranger,
      "delete",
      `/training/runs/${run.id}`,
      { revision: 0 },
      404,
    );
  });

  it("flow 4: create recurring todo -> complete -> spawns exactly one successor (isolated from second account)", async () => {
    const [owner, stranger] = await registerPair();

    const todo = (
      await call(
        owner,
        "post",
        "/todos",
        {
          title: "Đọc sách 30 phút",
          deadline: today,
          important: true,
          recurrence: "daily",
        },
        201,
      )
    ).body;
    expect(todo).toMatchObject({
      title: "Đọc sách 30 phút",
      deadline: today,
      important: true,
      recurrence: "daily",
      done: false,
      revision: 0,
    });

    const completed = (
      await call(owner, "post", `/todos/${todo.id}/complete`, { revision: 0 })
    ).body;
    expect(completed.item.done).toBe(true);
    expect(completed.next).not.toBeNull();
    expect(completed.next).toMatchObject({
      title: "Đọc sách 30 phút",
      important: true,
      recurrence: "daily",
      done: false,
    });
    expect(completed.next.deadline > today).toBe(true);

    // Repeating complete is idempotent and does not spawn a second successor
    const duplicateComplete = (
      await call(owner, "post", `/todos/${todo.id}/complete`, { revision: 0 })
    ).body;
    expect(duplicateComplete.next).toBeNull();

    const openList = (await call(owner, "get", "/todos?view=open")).body;
    expect(openList.total).toBe(1);
    expect(openList.items[0].id).toBe(completed.next.id);

    const doneList = (await call(owner, "get", "/todos?view=done")).body;
    expect(doneList.total).toBe(1);
    expect(doneList.items[0].id).toBe(todo.id);

    // Second account cannot see or mutate owner's todos
    expect((await call(stranger, "get", "/todos?view=open")).body.total).toBe(
      0,
    );
    expect((await call(stranger, "get", "/todos?view=done")).body.total).toBe(
      0,
    );
    expect((await call(stranger, "get", "/todos/summary")).body).toEqual({
      today: 0,
      overdue: 0,
      items: [],
    });
    await call(
      stranger,
      "patch",
      `/todos/${completed.next.id}`,
      { revision: 0, title: "Can thiệp" },
      404,
    );
    await call(
      stranger,
      "post",
      `/todos/${completed.next.id}/complete`,
      { revision: 0 },
      404,
    );
    await call(stranger, "delete", `/todos/${todo.id}`, { revision: 1 }, 404);
  });
});
