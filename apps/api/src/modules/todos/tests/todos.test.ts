process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";

import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../../../app";
import { env } from "../../../config/env";
import { Clock } from "../../../core/clock";
import { mongoTransactions } from "../../../core/transactions";
import { mongoUserAccess } from "../../../core/users";
import { RefreshToken } from "../../auth/model";
import { User } from "../../users/model";
import { TodoTask, todoModels } from "../models";
import { todoPaths, todoSchemas } from "../openapi";
import { nextDeadline } from "../recurrence";
import { MongoTodoRepository } from "../todo.repository";
import { TodoService } from "../todo.service";

let replica: MongoMemoryReplSet;
let userA: string;
let userB: string;
let tokenA: string;

let currentNow = new Date("2026-12-21T05:00:00.000Z"); // 2026-12-21 Asia/Ho_Chi_Minh
const mutableClock: Clock = { now: () => currentNow };

const signToken = (userId: string, family: string) =>
  jwt.sign({ version: 0, family }, env.JWT_SECRET, {
    subject: userId,
    issuer: "mam-chung",
    audience: "mam-chung-web",
    expiresIn: "15m",
  });

function buildTodoService(clock: Clock = mutableClock) {
  return new TodoService(
    new MongoTodoRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
}

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(replica.getUri());
  for (const m of [User, RefreshToken, ...todoModels]) {
    await m.init();
  }
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

beforeEach(async () => {
  currentNow = new Date("2026-12-21T05:00:00.000Z");
  for (const m of [User, RefreshToken, ...todoModels]) {
    await m.collection.deleteMany({});
  }
  const created = await User.create([
    {
      name: "Minh",
      email: "minh@todos.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      name: "Lan",
      email: "lan@todos.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
  ]);
  [userA, userB] = created.map((u) => u.id as string);
  await RefreshToken.create({
    userId: userA,
    tokenHash: "a".repeat(64),
    family: "fa",
    securityVersion: 0,
    expiresAt: new Date(Date.now() + 86400000),
  });
  tokenA = signToken(userA, "fa");
});

describe("B1.4 Simple todos module", () => {
  it("computes nextDeadline across overdue daily, early completion, weekly, 31/01 -> 28/02 -> 31/03, and leap years", () => {
    // Daily overdue 10 days -> today
    expect(nextDeadline("2026-12-11", "daily", 11, "2026-12-21")).toBe(
      "2026-12-21",
    );
    // Daily due today -> tomorrow
    expect(nextDeadline("2026-12-21", "daily", 21, "2026-12-21")).toBe(
      "2026-12-22",
    );
    // Daily completed early before deadline -> period after deadline
    expect(nextDeadline("2026-12-25", "daily", 25, "2026-12-21")).toBe(
      "2026-12-26",
    );

    // Weekly due today, overdue, and early
    expect(nextDeadline("2026-12-21", "weekly", 21, "2026-12-21")).toBe(
      "2026-12-28",
    );
    expect(nextDeadline("2026-12-01", "weekly", 1, "2026-12-21")).toBe(
      "2026-12-22",
    );
    expect(nextDeadline("2026-12-25", "weekly", 25, "2026-12-21")).toBe(
      "2027-01-01",
    );

    // Monthly anchored at 31 in non-leap year: 31/01 -> 28/02 -> 31/03
    const feb2026 = nextDeadline("2026-01-31", "monthly", 31, "2026-01-31");
    expect(feb2026).toBe("2026-02-28");
    const mar2026 = nextDeadline(feb2026, "monthly", 31, "2026-02-28");
    expect(mar2026).toBe("2026-03-31");

    // Monthly anchored at 31 in leap year 2028: 31/01 -> 29/02 -> 31/03
    const feb2028 = nextDeadline("2028-01-31", "monthly", 31, "2028-01-31");
    expect(feb2028).toBe("2028-02-29");
    const mar2028 = nextDeadline(feb2028, "monthly", 31, "2028-02-29");
    expect(mar2028).toBe("2028-03-31");

    // Monthly overdue across multiple months
    expect(nextDeadline("2026-01-31", "monthly", 31, "2026-04-15")).toBe(
      "2026-04-30",
    );
  });

  it("spawns exactly one next recurring todo on double-complete, concurrent complete, and reopen-then-complete", async () => {
    const service = buildTodoService();

    // Recurring without deadline -> 400 DEADLINE_REQUIRED
    await expect(
      service.create(userA, { title: "Uống nước", recurrence: "daily" }),
    ).rejects.toMatchObject({ status: 400, code: "DEADLINE_REQUIRED" });

    const created = await service.create(userA, {
      title: "Đóng tiền điện",
      deadline: "2026-01-31",
      important: true,
      recurrence: "monthly",
    });
    expect(created).toMatchObject({
      title: "Đóng tiền điện",
      deadline: "2026-01-31",
      important: true,
      recurrence: "monthly",
      done: false,
      overdue: true,
      revision: 0,
    });

    // Verify legacy creatorName default persisted
    const rawDoc = await TodoTask.findById(created.id);
    expect(rawDoc!.creatorName).toBe("Minh");
    expect(rawDoc!.anchorDay).toBe(31);

    // 1. Complete twice sequentially (even sending old revision 0 on 2nd click -> status checked before revision!)
    currentNow = new Date("2026-01-31T05:00:00.000Z");
    const firstComplete = await service.complete(userA, created.id, {
      revision: 0,
    });
    expect(firstComplete.item.done).toBe(true);
    expect(firstComplete.item.revision).toBe(1);
    expect(firstComplete.next).not.toBeNull();
    expect(firstComplete.next!.deadline).toBe("2026-02-28");

    const secondComplete = await service.complete(userA, created.id, {
      revision: 0,
    });
    expect(secondComplete.item.revision).toBe(1);
    expect(secondComplete.next).toBeNull();
    expect(await TodoTask.countDocuments({ sourceTaskId: created.id })).toBe(1);

    // 2. Reopen and complete again -> no second spawn, next is null
    const reopened = await service.reopen(userA, created.id, { revision: 1 });
    expect(reopened.done).toBe(false);
    expect(reopened.completedAt).toBeNull();
    expect(reopened.revision).toBe(2);

    // Reopen on already-open task checks status before revision and does not bump revision
    const reopenAgain = await service.reopen(userA, created.id, {
      revision: 0,
    });
    expect(reopenAgain.revision).toBe(2);

    const completeAfterReopen = await service.complete(userA, created.id, {
      revision: 2,
    });
    expect(completeAfterReopen.item.done).toBe(true);
    expect(completeAfterReopen.item.revision).toBe(3);
    expect(completeAfterReopen.next).toBeNull();
    expect(await TodoTask.countDocuments({ sourceTaskId: created.id })).toBe(1);

    // 3. Concurrent complete calls on the spawned February task -> only one March task created
    currentNow = new Date("2026-02-28T05:00:00.000Z");
    const febId = firstComplete.next!.id;
    const parallel = await Promise.allSettled([
      service.complete(userA, febId, { revision: 0 }),
      service.complete(userA, febId, { revision: 0 }),
    ]);
    const fulfilled = parallel.filter((r) => r.status === "fulfilled");
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    expect(await TodoTask.countDocuments({ sourceTaskId: febId })).toBe(1);
    const marchDoc = await TodoTask.findOne({ sourceTaskId: febId });
    expect(marchDoc!.deadline).toBe("2026-03-31");
  });

  it("filters and sorts today/open/done views, preserves legacy URGENT priority and archived-list tasks, hides shared/shopping/cancelled, and enforces 404/409", async () => {
    const service = buildTodoService();

    // Seed legacy tasks directly into `tasks` collection:
    // - URGENT legacy task in an archived listId, missing anchorDay
    const archivedListId = new mongoose.Types.ObjectId();
    const [urgentLegacy] = await TodoTask.create([
      {
        title: "Việc khẩn cũ",
        deadline: "2026-12-21",
        priority: "URGENT",
        status: "IN_PROGRESS",
        createdBy: userA,
        creatorName: "Minh",
        coupleId: null,
        listId: archivedListId,
        kind: "task",
      },
    ]);

    // - Hidden tasks: shared (coupleId != null), shopping, CANCELLED, foreign user
    const [sharedTask, shoppingTask, cancelledTask, foreignTask] =
      await TodoTask.create([
        {
          title: "Việc chung đôi",
          deadline: "2026-12-21",
          createdBy: userA,
          creatorName: "Minh",
          coupleId: new mongoose.Types.ObjectId(),
          kind: "task",
        },
        {
          title: "Mua rau",
          deadline: "2026-12-21",
          createdBy: userA,
          creatorName: "Minh",
          coupleId: null,
          kind: "shopping",
        },
        {
          title: "Đã hủy",
          deadline: "2026-12-21",
          status: "CANCELLED",
          createdBy: userA,
          creatorName: "Minh",
          coupleId: null,
          kind: "task",
        },
        {
          title: "Của Lan",
          deadline: "2026-12-21",
          createdBy: userB,
          creatorName: "Lan",
          coupleId: null,
          kind: "task",
        },
      ]);

    // Create additional personal tasks for sorting tests
    const overdueNormal = await service.create(userA, {
      title: "Quá hạn thường",
      deadline: "2026-12-19",
      important: false,
    });
    const todayNormal = await service.create(userA, {
      title: "Hôm nay thường",
      deadline: "2026-12-21",
      important: false,
    });
    const futureImportant = await service.create(userA, {
      title: "Tuần sau quan trọng",
      deadline: "2026-12-28",
      important: true,
    });
    const noDeadline = await service.create(userA, {
      title: "Không hạn",
    });

    // Complete two tasks at different timestamps for `done` view sorting
    const done1 = await service.create(userA, { title: "Xong trước" });
    currentNow = new Date("2026-12-21T06:00:00.000Z");
    await service.complete(userA, done1.id, { revision: 0 });

    const done2 = await service.create(userA, { title: "Xong sau" });
    currentNow = new Date("2026-12-21T07:00:00.000Z");
    await service.complete(userA, done2.id, { revision: 0 });

    const expired = await service.list(userA, { view: "expired" });
    expect(expired.items).toMatchObject([
      { id: overdueNormal.id, overdue: true },
    ]);
    const todayPage = await service.list(userA, { view: "today" });
    expect(todayPage.items.map((t) => t.id)).toEqual([
      urgentLegacy.id as string,
      todayNormal.id,
    ]);

    expect(todayPage.items[1].overdue).toBe(false);
    expect(todayPage.items[0].important).toBe(true);

    // 2. view=open -> unexpired, has deadline before no deadline, deadline asc, important first
    const openPage = await service.list(userA, {});
    expect(openPage.items.map((t) => t.id)).toEqual([
      urgentLegacy.id as string,
      todayNormal.id,
      futureImportant.id,
      noDeadline.id,
    ]);

    // 3. view=done -> completedAt desc
    const donePage = await service.list(userA, { view: "done" });
    expect(donePage.items.map((t) => t.id)).toEqual([done2.id, done1.id]);

    // 4. summary -> today counts strictly due today (2), overdue counts strictly < today (1)
    const sum = await service.summary(userA);
    expect(sum.today).toBe(2);
    expect(sum.overdue).toBe(1);
    expect(sum.items.map((t) => t.id)).toEqual([
      urgentLegacy.id as string,
      todayNormal.id,
    ]);

    // 5. Editing title on URGENT legacy task in archived list preserves URGENT priority
    const renamedUrgent = await service.update(
      userA,
      urgentLegacy.id as string,
      {
        revision: 0,
        title: "Việc khẩn đã đổi tên",
      },
    );
    expect(renamedUrgent.important).toBe(true);
    expect(renamedUrgent.title).toBe("Việc khẩn đã đổi tên");
    expect((await TodoTask.findById(urgentLegacy._id))!.priority).toBe(
      "URGENT",
    );

    // Toggling important false -> MEDIUM, true -> HIGH, keeping true -> stays HIGH
    const lowered = await service.update(userA, urgentLegacy.id as string, {
      revision: 1,
      important: false,
    });
    expect(lowered.important).toBe(false);
    expect((await TodoTask.findById(urgentLegacy._id))!.priority).toBe(
      "MEDIUM",
    );

    const raised = await service.update(userA, urgentLegacy.id as string, {
      revision: 2,
      important: true,
      deadline: "2026-12-20",
    });
    expect(raised.important).toBe(true);
    expect(raised.deadline).toBe("2026-12-20");
    expect((await TodoTask.findById(urgentLegacy._id))!.priority).toBe("HIGH");

    const keptImportant = await service.update(
      userA,
      urgentLegacy.id as string,
      {
        revision: 3,
        important: true,
        deadline: null,
      },
    );
    expect(keptImportant.important).toBe(true);
    expect(keptImportant.deadline).toBeNull();

    // Default query on service.list, stale revision on complete & reopen, and legacy recurring task missing anchorDay
    expect((await service.list(userA)).total).toBe(4);
    await expect(
      service.complete(userA, urgentLegacy.id as string, { revision: 0 }),
    ).rejects.toMatchObject({ status: 409, code: "TODO_CHANGED" });
    await expect(
      service.reopen(userA, done1.id, { revision: 0 }),
    ).rejects.toMatchObject({ status: 409, code: "TODO_CHANGED" });
    await expect(
      service.reopen(userB, done1.id, { revision: 1 }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    const [legacyRecurringNoAnchor] = await TodoTask.create([
      {
        title: "Lặp cũ thiếu anchorDay",
        deadline: "2026-12-21",
        recurrence: "daily",
        anchorDay: null,
        createdBy: userA,
        creatorName: "Minh",
        coupleId: null,
        kind: "task",
      },
    ]);
    const completedLegacyRec = await service.complete(
      userA,
      legacyRecurringNoAnchor.id as string,
      { revision: 0 },
    );
    expect(completedLegacyRec.next?.deadline).toBe("2026-12-22");

    // Setting recurrence without deadline on update -> 400 DEADLINE_REQUIRED
    await expect(
      service.update(userA, noDeadline.id, {
        revision: 0,
        recurrence: "weekly",
      }),
    ).rejects.toMatchObject({ status: 400, code: "DEADLINE_REQUIRED" });

    // Stale revision -> 409 TODO_CHANGED
    await expect(
      service.update(userA, urgentLegacy.id as string, {
        revision: 0,
        title: "Cũ",
      }),
    ).rejects.toMatchObject({ status: 409, code: "TODO_CHANGED" });
    await expect(
      service.remove(userA, urgentLegacy.id as string, { revision: 0 }),
    ).rejects.toMatchObject({ status: 409, code: "TODO_CHANGED" });

    // Hidden & foreign tasks return 404 NOT_FOUND
    for (const hiddenId of [
      sharedTask.id as string,
      shoppingTask.id as string,
      cancelledTask.id as string,
      foreignTask.id as string,
    ]) {
      await expect(
        service.update(userA, hiddenId, { revision: 0, title: "X" }),
      ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
      await expect(
        service.complete(userA, hiddenId, { revision: 0 }),
      ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
      await expect(
        service.remove(userA, hiddenId, { revision: 0 }),
      ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
    }
  });

  it("mounts /api/todos and /api/training routes in app.ts and handles full HTTP lifecycle", async () => {
    const app = createApp();

    // Unauthenticated -> 401
    expect((await request(app).get("/api/todos")).status).toBe(401);
    expect((await request(app).get("/api/training/summary")).status).toBe(401);
    // Unmatched route still returns 404 (auth middleware properly scoped)
    expect((await request(app).get("/api/does-not-exist")).status).toBe(404);

    const created = await request(app)
      .post("/api/todos")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ title: "Đọc sách 30 phút", important: true });
    expect(created.status).toBe(201);

    const patched = await request(app)
      .patch(`/api/todos/${created.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 0, title: "Đọc sách 45 phút" });
    expect(patched.status).toBe(200);
    expect(patched.body.title).toBe("Đọc sách 45 phút");

    const completed = await request(app)
      .post(`/api/todos/${created.body.id}/complete`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 1 });
    expect(completed.status).toBe(200);
    expect(completed.body.item.done).toBe(true);

    const reopened = await request(app)
      .post(`/api/todos/${created.body.id}/reopen`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 2 });
    expect(reopened.status).toBe(200);
    expect(reopened.body.done).toBe(false);

    const sumRes = await request(app)
      .get("/api/todos/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(sumRes.status).toBe(200);

    const trainingSum = await request(app)
      .get("/api/training/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(trainingSum.status).toBe(200);
    expect(trainingSum.body).toEqual({ sessionsThisWeek: 0, last: null });

    const deleted = await request(app)
      .delete(`/api/todos/${created.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 3 });
    expect(deleted.status).toBe(204);
  });

  it("counts finished and open tasks by local day", async () => {
    const service = buildTodoService();
    const add = (title: string, deadline: string | null) =>
      service.create(userA, { title, deadline });
    const finish = async (id: string, at: string) => {
      currentNow = new Date(at);
      await service.complete(userA, id, { revision: 0 });
      currentNow = new Date("2026-12-21T05:00:00.000Z");
    };
    // 23:30 on the 14th in Vietnam, just before the seven days begin
    await finish((await add("cũ", null)).id, "2026-12-14T16:30:00.000Z");
    // 00:30 on the 15th in Vietnam, one day late
    await finish((await add("trễ", "2026-12-14")).id, "2026-12-14T17:30:00Z");
    await finish((await add("đúng", "2026-12-20")).id, "2026-12-20T05:00:00Z");
    await finish((await add("tự do", null)).id, "2026-12-20T05:00:00Z");
    await add("quá hạn", "2026-12-20");
    await add("quá hạn lâu", "2026-10-01");
    await add("hôm nay", "2026-12-21");
    await add("sắp tới", "2026-12-25");
    await add("không hạn", null);
    await service.create(userB, { title: "của người khác" });

    const stats = await service.stats(userA, { days: "7" });
    expect(stats.days).toHaveLength(7);
    expect(stats.days[0]).toEqual({ date: "2026-12-15", done: 1, open: 0 });
    expect(stats.days[5]).toEqual({ date: "2026-12-20", done: 2, open: 1 });
    expect(stats.days[6]).toEqual({ date: "2026-12-21", done: 0, open: 1 });
    expect(stats).toMatchObject({
      done: 3,
      onTime: 1,
      late: 1,
      open: { overdue: 2, today: 1, upcoming: 1, noDeadline: 1 },
    });
    expect((await service.stats(userA)).done).toBe(4);

    const viaHttp = await request(createApp())
      .get("/api/todos/stats?days=8")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(viaHttp.status).toBe(400);
  });
});

it("spawns only one successor per missed series across concurrent reads", async () => {
  const s = buildTodoService();
  const gym = await s.create(userA, {
    title: "Tập gym",
    deadline: "2026-12-21",
    recurrence: "daily",
  });
  await s.create(userA, {
    title: "Week",
    deadline: "2026-12-07",
    recurrence: "weekly",
  });
  await s.create(userA, {
    title: "Month",
    deadline: "2026-10-31",
    recurrence: "monthly",
  });
  currentNow = new Date("2026-12-23T05:00Z");
  const [page, summary, stats] = await Promise.all([
    s.list(userA),
    s.summary(userA),
    s.stats(userA),
  ]);
  expect(page.items.map((i) => i.deadline)).toEqual([
    "2026-12-23",
    "2026-12-28",
    "2026-12-31",
  ]);
  expect(summary).toMatchObject({
    today: 1,
    overdue: 3,
    items: [{ title: "Tập gym" }],
  });
  expect(stats.open).toMatchObject({ today: 1, overdue: 3, upcoming: 2 });
  expect(
    (await s.list(userA, { view: "expired" })).items.map((i) => i.deadline),
  ).toEqual(["2026-12-21", "2026-12-07", "2026-10-31"]);
  await s.remove(userA, page.items[0].id, { revision: 0 });
  expect((await s.summary(userA)).today).toBe(0);
  expect((await s.complete(userA, gym.id, { revision: 0 })).next).toBeNull();
});

it("persists order across pages and recurring days without changing revisions", async () => {
  const s = buildTodoService();
  const input = { deadline: "2026-12-21", recurrence: "daily" };
  const first = await s.create(userA, { ...input, title: "First" });
  const second = await s.create(userA, { ...input, title: "Second" });
  const other = await s.create(userB, { ...input, title: "Other" });
  await s.order(userA, {
    ids: [other.id, new mongoose.Types.ObjectId().toString(), first.id],
  });
  await s.create(userA, {
    title: "New",
    important: true,
    deadline: input.deadline,
  });
  expect(
    (await s.list(userA, { view: "today", page: 2, limit: 1 })).items[0].id,
  ).toBe(second.id);
  expect(
    (await s.summary(userA)).items.map((i) => [i.title, i.revision]),
  ).toEqual([
    ["First", 0],
    ["Second", 0],
    ["New", 0],
  ]);
  expect((await TodoTask.findById(other.id))?.sortOrder).toBeNull();
  await s.complete(userA, first.id, { revision: 0 });
  currentNow = new Date("2026-12-22T05:00Z");
  expect((await s.list(userA)).items.map((i) => i.title)).toEqual([
    "First",
    "Second",
  ]);
  const put = (ids: string[]) =>
    request(createApp())
      .put("/api/todos/order")
      .set("Authorization", "Bearer " + tokenA)
      .send({ ids });
  await put([first.id]).expect(204);
  await put([first.id, first.id]).expect(400);
});

it("describes the two 204 responses separately", () => {
  expect(todoPaths["/todos/order"].put.responses[204].description).toBe(
    "Đã lưu thứ tự",
  );
  expect(todoPaths["/todos/{id}"].delete.responses[204].description).toBe(
    "Đã xóa",
  );
});

it("adds seconds without changing revision and carries only the estimate to the next task", async () => {
  const s = buildTodoService();
  const task = await s.create(userA, {
    title: "Gym",
    deadline: "2026-12-21",
    recurrence: "daily",
    estimateMinutes: 20,
  });
  expect(task).toMatchObject({ estimateMinutes: 20, timeSpentSeconds: 0 });
  const post = (seconds: number, id = task.id) =>
    request(createApp())
      .post("/api/todos/" + id + "/time")
      .set("Authorization", "Bearer " + tokenA)
      .send({ seconds });
  for (const n of [0, 1.5, 43201]) await post(n).expect(400);
  for (const n of [0, 1.5, 1441])
    await expect(
      s.create(userA, { title: "Bad", estimateMinutes: n }),
    ).rejects.toThrow();
  await Promise.all([post(1).expect(200), post(43200).expect(200)]);
  const { item, next } = await s.complete(userA, task.id, { revision: 0 });
  expect(item).toMatchObject({ timeSpentSeconds: 43201 });
  expect(next).toMatchObject({ estimateMinutes: 20, timeSpentSeconds: 0 });
  expect((await post(2).expect(200)).body).toMatchObject({
    revision: 1,
    timeSpentSeconds: 43203,
  });
  expect(
    await s.update(userA, task.id, { revision: 1, estimateMinutes: null }),
  ).toMatchObject({ estimateMinutes: null });
  await s.remove(userA, task.id, { revision: 2 });
  await post(1).expect(404);
  await post(1, (await s.create(userB, { title: "Other" })).id).expect(404);
});

it("keeps timeSpentSeconds on Todo only, outside the summary counts", () => {
  expect(todoSchemas.TodoSummary.properties).not.toHaveProperty(
    "timeSpentSeconds",
  );
  expect(todoSchemas.Todo.properties).toHaveProperty("timeSpentSeconds");
});
