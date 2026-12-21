import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { planDays, setsIn } from "../features/training/plan";
import { weekAt, weekdayOf } from "../features/training/planWeek";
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
