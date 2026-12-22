import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shiftDay, shiftMonth, todayIn } from "../lib/day";
import { formatShortMoney, parseDecimal, parseMoney } from "../lib/format";
import { applyMotion, isCalm, setMotion } from "../lib/motion";
import { pageList } from "../components/ui/Pager";
import { cheerLine, streakDays } from "../features/home/cheer";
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
describe("âm thanh vui nhộn", () => {
  // A fresh module each time, so no sound player is kept from an earlier test.
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });
  it("mặc định bật, tắt thì nhớ khóa off", async () => {
    const { setSound, soundOn } = await import("../lib/fun");
    expect(soundOn()).toBe(true);
    setSound(false);
    expect(localStorage.getItem("mam-chung-sound")).toBe("off");
    expect(soundOn()).toBe(false);
    setSound(true);
    expect(localStorage.getItem("mam-chung-sound")).toBeNull();
  });
  it("không có Web Audio thì im lặng", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const { play } = await import("../lib/fun");
    expect(() => play("pop")).not.toThrow();
  });
  it("play tạo nốt khi bật, im khi tắt", async () => {
    let notes = 0;
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    vi.stubGlobal(
      "AudioContext",
      class {
        state = "running";
        currentTime = 0;
        destination = {};
        resume = async () => {};
        createOscillator() {
          notes++;
          return { frequency: param, connect() {}, start() {}, stop() {} };
        }
        createGain() {
          return { gain: param, connect() {} };
        }
      },
    );
    const { play, setSound } = await import("../lib/fun");
    play("pop");
    expect(notes).toBe(1);
    setSound(false);
    play("pop");
    expect(notes).toBe(1);
  });
});
describe("pháo giấy", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      setTransform() {},
    } as unknown as CanvasRenderingContext2D);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
    document.body.innerHTML = "";
  });
  it("bắn khi bật hiệu ứng", async () => {
    const { burst } = await import("../lib/fun");
    burst(10, 10);
    expect(document.querySelector("canvas")).not.toBeNull();
  });
  it("không chạy khi tắt hiệu ứng", async () => {
    setMotion(false);
    const { burst } = await import("../lib/fun");
    burst(10, 10);
    expect(document.querySelector("canvas")).toBeNull();
  });
});
it("câu động viên theo số việc", () => {
  const line = (left: number, done: number, trainedToday = false) =>
    cheerLine({ left, done, trainedToday });
  expect(line(0, 0)).toBe("Hôm nay chưa có việc nào. Thêm một việc nhé! 🌱");
  expect(line(0, 3)).toBe(
    "Xuất sắc! Xong hết việc hôm nay rồi, nghỉ ngơi thôi! 🎉",
  );
  expect(line(4, 0)).toBe("Hôm nay có 4 việc, cùng làm nhé! 💪");
  expect(line(4, 0, true)).toBe("Hôm nay tập xong rồi, xử nốt 4 việc nhé! 💪");
  expect(line(2, 1)).toBe("Sắp về đích rồi! Chỉ còn đúng 2 việc nữa thôi 🔥");
  expect(line(5, 2)).toBe("Quá mượt! Đã xong 2 việc, còn 5 việc nữa nhé ✨");
});
it("chuỗi ngày chăm chỉ", () => {
  const day = (date: string, done: number) => ({ date, done, open: 0 });
  const today = "2026-12-22";
  expect(
    streakDays(
      [day("2026-12-20", 1), day("2026-12-21", 2), day(today, 1)],
      today,
    ),
  ).toBe(3);
  // Nothing finished yet today: counted from yesterday, not back to 0.
  expect(
    streakDays(
      [day("2026-12-20", 1), day("2026-12-21", 2), day(today, 0)],
      today,
    ),
  ).toBe(2);
  // A day with nothing finished ends the run.
  expect(
    streakDays(
      [
        day("2026-12-19", 4),
        day("2026-12-20", 0),
        day("2026-12-21", 1),
        day(today, 1),
      ],
      today,
    ),
  ).toBe(2);
  expect(
    streakDays([day("2026-12-31", 1), day("2027-01-01", 1)], "2027-01-01"),
  ).toBe(2);
  expect(streakDays([], today)).toBe(0);
});
