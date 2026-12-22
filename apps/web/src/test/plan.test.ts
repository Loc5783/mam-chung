import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  editedLabel,
  historyWeeks,
  weekSummary,
  weekTitle,
} from "../features/training/api";
import { planDays, planLabel, setsIn } from "../features/training/plan";
import { loggedDays, weekAt, weekdayOf } from "../features/training/planWeek";
import type { LiftSet, Workout } from "../features/training/types";
it("số hiệp mỗi ngày khớp lịch gốc", () => {
  const byDay = [1, 2, 3, 4, 5].map((week) =>
    planDays.map((day) => setsIn(day, week)),
  );
  expect(byDay).toEqual([
    [11, 12, 11, 0, 10, 14, 0],
    [15, 15, 15, 0, 12, 16, 0],
    [17, 18, 17, 0, 15, 19, 0],
    [19, 18, 18, 0, 16, 21, 0],
    [11, 11, 11, 0, 10, 13, 0],
  ]);
});
it("bài nào trong lịch cũng có sẵn để ghi", () => {
  const seed = readFileSync("../api/src/modules/training/seed.ts", "utf8");
  for (const { name } of planDays.flatMap((d) => d.exercises))
    expect(seed).toContain(`"${name}"`);
});
it("tuần tự tăng vào thứ Hai và dừng ở tuần 5", () => {
  expect(weekdayOf("2026-12-21")).toBe(1);
  expect(weekdayOf("2026-12-27")).toBe(7);
  expect(weekAt(null, "2026-12-21")).toBe(1);
  expect(weekAt("2026-12-21", "2026-12-27")).toBe(1);
  expect(weekAt("2026-12-21", "2026-12-28")).toBe(2);
  expect(weekAt("2026-12-21", "2027-03-01")).toBe(5);
});
it("ghi rõ buổi nào trong lịch", () => {
  expect(planLabel({ week: 1, day: 1 })).toBe("Tuần 1 · Thứ 2: Chân");
  expect(planLabel({ week: 5, day: 6 })).toBe(
    "Tuần 5 · Thứ 7: Vai, tay và bụng",
  );
});
it("sửa hôm nay thì ghi giờ, hôm khác thì ghi ngày, theo múi giờ", () => {
  const zone = "Asia/Ho_Chi_Minh";
  expect(editedLabel("2026-12-21T07:05:00.000Z", zone, "2026-12-21")).toBe(
    "Đã sửa 14:05",
  );
  // 18:30 UTC is already the next morning in Vietnam.
  expect(editedLabel("2026-12-20T18:30:00.000Z", zone, "2026-12-21")).toBe(
    "Đã sửa 01:30",
  );
  expect(editedLabel("2026-12-20T07:05:00.000Z", zone, "2026-12-21")).toBe(
    "Đã sửa 20/12/2026",
  );
});
it("ngày đã ghi của một tuần, chỉ tính từ khi bắt đầu lịch", () => {
  const items = [
    { workoutId: "a", date: "2026-11-02", week: 1, day: 1 },
    { workoutId: "b", date: "2026-12-21", week: 1, day: 1 },
    { workoutId: "c", date: "2026-12-23", week: 1, day: 3 },
    { workoutId: "d", date: "2026-12-28", week: 2, day: 1 },
  ];
  expect(loggedDays(items, 1, "2026-12-21")).toEqual(
    new Map([
      [1, "2026-12-21"],
      [3, "2026-12-23"],
    ]),
  );
  // An earlier round of the programme counts only when no start is kept.
  expect(loggedDays(items.slice(0, 1), 1, "2026-12-21").size).toBe(0);
  expect(loggedDays(items.slice(0, 1), 1, null)).toEqual(
    new Map([[1, "2026-11-02"]]),
  );
});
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
