import { expect, it } from "vitest";
import { shiftDay, shiftMonth, todayIn } from "../lib/day";
import {
  formatDuration,
  formatPace,
  formatShortMoney,
  parseDecimal,
  parseMoney,
} from "../lib/format";
it("hôm nay theo múi giờ tài khoản, không theo máy", () => {
  const now = new Date("2026-12-31T18:00:00Z");
  expect(todayIn("Asia/Ho_Chi_Minh", now)).toBe("2027-01-01");
  expect(todayIn("America/New_York", now)).toBe("2026-12-31");
});
it("dịch ngày và tháng qua năm mới", () => {
  expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
  expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
});
it("đọc và viết số kiểu Việt Nam", () => {
  expect(parseMoney("1.250.000")).toBe(1250000);
  expect(parseDecimal("42,5")).toBe(42.5);
  expect(parseDecimal("")).toBeNaN();
  expect(formatShortMoney(1500000)).toBe("1,5 tr");
  expect(formatDuration(3725)).toBe("1:02:05");
  expect(formatPace(343)).toBe("5:43/km");
});
