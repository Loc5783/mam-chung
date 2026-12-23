import { instructions } from "../prompt";

const calendar = (today: string) =>
  instructions({ today, expense: [], income: [] })
    .split("\n")
    .filter((line) => line.startsWith('- "tuần'));

describe("Lịch tuần trong lời dặn cho AI", () => {
  it("ghi sẵn ngày của tuần trước, tuần này và tuần sau, qua cả năm mới", () => {
    expect(calendar("2026-12-23")).toEqual([
      '- "tuần trước": thứ 2 2026-12-14, thứ 3 2026-12-15, thứ 4 2026-12-16, thứ 5 2026-12-17, thứ 6 2026-12-18, thứ 7 2026-12-19, chủ nhật 2026-12-20',
      '- "tuần này": thứ 2 2026-12-21, thứ 3 2026-12-22, thứ 4 2026-12-23, thứ 5 2026-12-24, thứ 6 2026-12-25, thứ 7 2026-12-26, chủ nhật 2026-12-27',
      '- "tuần sau": thứ 2 2026-12-28, thứ 3 2026-12-29, thứ 4 2026-12-30, thứ 5 2026-12-31, thứ 6 2027-01-01, thứ 7 2027-01-02, chủ nhật 2027-01-03',
    ]);
  });

  it("tính chủ nhật là ngày cuối của tuần này", () => {
    expect(calendar("2026-12-27")).toEqual(calendar("2026-12-21"));
    expect(calendar("2026-12-28")).not.toEqual(calendar("2026-12-27"));
  });
});
