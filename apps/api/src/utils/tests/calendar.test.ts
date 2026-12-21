import {
  calendarDate,
  dayInZone,
  monthRange,
  shiftDay,
  shiftMonth,
  todayInZone,
} from "../calendar";
const zone = "Asia/Ho_Chi_Minh";
describe("calendar", () => {
  it("uses the local day around midnight and new year", () => {
    expect(todayInZone(new Date("2026-12-31T16:59:59Z"), zone)).toBe(
      "2026-12-31",
    );
    expect(dayInZone(new Date("2026-12-31T17:00:00Z"), zone)).toBe(
      "2027-01-01",
    );
  });
  it("shifts days and months across year and leap boundaries", () => {
    expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -12)).toBe("2025-01");
    expect(calendarDate(2028, 3, 0).toISOString()).toBe(
      "2028-02-29T00:00:00.000Z",
    );
  });
  it("returns a half-open month range in the local zone", () => {
    expect(monthRange("2026-12", zone)).toEqual({
      start: new Date("2026-11-30T17:00:00Z"),
      end: new Date("2026-12-31T17:00:00Z"),
    });
    expect(monthRange("2028-02", zone).end).toEqual(
      new Date("2028-02-29T17:00:00Z"),
    );
  });
});
