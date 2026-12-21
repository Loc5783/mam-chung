import { localDateParts, zonedDate } from "./dates";
/** UTC midnight of a calendar day; overflowing months and days roll over. */
export function calendarDate(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}
const dayString = (date: Date) => date.toISOString().slice(0, 10);
export function dayInZone(date: Date, zone: string) {
  const p = localDateParts(date, zone);
  return dayString(calendarDate(p.year, p.month, p.day));
}
export const todayInZone = dayInZone;
export function shiftDay(day: string, days: number) {
  const [y, m, d] = day.split("-").map(Number);
  return dayString(calendarDate(y, m, d + days));
}
export function shiftMonth(month: string, months: number) {
  const [y, m] = month.split("-").map(Number);
  return dayString(calendarDate(y, m + months, 1)).slice(0, 7);
}
/** Half-open range [start, end) of a local month. */
export function monthRange(month: string, zone: string) {
  const first = (value: string) => {
    const [y, m] = value.split("-").map(Number);
    return zonedDate(y, m, 1, zone);
  };
  return { start: first(month), end: first(shiftMonth(month, 1)) };
}
