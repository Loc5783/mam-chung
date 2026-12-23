import { useAuthStore } from "../features/auth/store";
/** Days travel as YYYY-MM-DD and months as YYYY-MM, never as Date. */
export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
export const useToday = () => todayIn(useAuthStore((s) => s.user!.timezone));
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
export function shiftDay(day: string, days: number) {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function shiftMonth(month: string, months: number) {
  const date = utc(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 7);
}
export const formatDay = (day: string) => day.split("-").reverse().join("/");
export const shortDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
export const formatMonth = (month: string) =>
  `${month.slice(5)}/${month.slice(0, 4)}`;
export function weekday(day: string) {
  const index = utc(day).getUTCDay();
  return index ? `Thứ ${index + 1}` : "Chủ nhật";
}
export function relativeDay(day: string, today: string) {
  if (day === today) return "Hôm nay";
  if (day === shiftDay(today, -1)) return "Hôm qua";
  if (day === shiftDay(today, 1)) return "Ngày mai";
  return formatDay(day);
}
