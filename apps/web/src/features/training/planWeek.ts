import { useState } from "react";
import { shiftDay } from "../../lib/day";
import type { PlanLogEntry } from "./types";
const key = "mam-chung-plan-start";
/** 1 is Monday, 7 is Sunday. */
export const weekdayOf = (day: string) =>
  new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
export const mondayOf = (day: string) => shiftDay(day, 1 - weekdayOf(day));
export function weekAt(start: string | null, today: string) {
  if (!start) return 1;
  const days = (Date.parse(mondayOf(today)) - Date.parse(start)) / 86400000;
  return Math.min(5, Math.max(1, Math.floor(days / 7) + 1));
}
/** Keeps the Monday the programme began, so the week moves on by itself. */
export function usePlanWeek(today: string) {
  const [start, setStart] = useState(() => localStorage.getItem(key));
  const setWeek = (week: number) => {
    const next = shiftDay(mondayOf(today), -7 * (week - 1));
    localStorage.setItem(key, next);
    setStart(next);
  };
  return { week: weekAt(start, today), start, started: !!start, setWeek };
}
/**
 * The last date each day of a programme week was logged. With a start kept,
 * an earlier round of the programme does not count.
 */
export function loggedDays(
  items: PlanLogEntry[],
  week: number,
  start: string | null,
) {
  const days = new Map<number, string>();
  for (const { date, week: w, day } of items)
    if (w === week && (!start || date >= start) && date > (days.get(day) ?? ""))
      days.set(day, date);
  return days;
}
