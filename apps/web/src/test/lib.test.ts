import { afterEach, describe, expect, it, vi } from "vitest";
import { shiftDay, shiftMonth, todayIn } from "../lib/day";
import { formatShortMoney, parseDecimal, parseMoney } from "../lib/format";
import { applyMotion, isCalm, setMotion } from "../lib/motion";
import { pageList } from "../components/ui/Pager";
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
});
describe("công tắc hiệu ứng", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });
  it("theo công tắc của web, không theo cài đặt Windows", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(isCalm()).toBe(false);
    setMotion(false);
    expect(isCalm()).toBe(true);
    expect(document.documentElement.dataset.motion).toBe("off");
    expect(localStorage.getItem("mam-chung-motion")).toBe("off");
    setMotion(true);
    expect(isCalm()).toBe(false);
    expect(document.documentElement.dataset.motion).toBe("on");
    expect(localStorage.getItem("mam-chung-motion")).toBeNull();
  });
  it("mở web thì gắn trạng thái công tắc lên trang", () => {
    localStorage.setItem("mam-chung-motion", "off");
    applyMotion();
    expect(document.documentElement.dataset.motion).toBe("off");
  });
});
describe("số trang rút gọn", () => {
  it("giữ trang đầu, trang cuối và hai bên trang đang xem", () => {
    expect(pageList(1, 1)).toEqual([1]);
    expect(pageList(2, 3)).toEqual([1, 2, 3]);
    expect(pageList(1, 5)).toEqual([1, 2, "gap", 5]);
    expect(pageList(4, 7)).toEqual([1, "gap", 3, 4, 5, "gap", 7]);
    expect(pageList(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});
