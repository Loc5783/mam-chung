import { useState } from "react";
import { shiftDay } from "../../lib/day";
const key = "mam-chung-plan-start";
/** 1 is Monday, 7 is Sunday. */
export const weekdayOf = (day: string) =>
  new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
const mondayOf = (day: string) => shiftDay(day, 1 - weekdayOf(day));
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
  return { week: weekAt(start, today), started: !!start, setWeek };
}
