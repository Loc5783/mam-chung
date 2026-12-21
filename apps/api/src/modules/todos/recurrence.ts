import { AppError } from "../../utils/AppError";
import { calendarDate, shiftDay } from "../../utils/calendar";
import { validDateOnly } from "../../utils/dates";
import { ActiveRecurrence, Recurrence } from "./types";

type RecurrenceStrategy = (
  deadline: string,
  anchorDay: number,
  today: string,
) => string;

function parseDayMs(value: string): number {
  const [y, m, d] = value.split("-").map(Number);
  return calendarDate(y, m, d).getTime();
}

function anchoredMonthDay(
  year: number,
  month: number,
  anchorDay: number,
): string {
  const lastDay = calendarDate(year, month + 1, 0).getUTCDate();
  return calendarDate(year, month, Math.min(anchorDay, lastDay))
    .toISOString()
    .slice(0, 10);
}

const recurrenceStrategies: Record<ActiveRecurrence, RecurrenceStrategy> = {
  daily: (deadline, _anchorDay, today) =>
    deadline < today ? today : shiftDay(deadline, 1),

  weekly: (deadline, _anchorDay, today) => {
    const diffDays = Math.round(
      (parseDayMs(today) - parseDayMs(deadline)) / 86400000,
    );
    const steps = diffDays <= 0 ? 1 : Math.ceil(diffDays / 7);
    return shiftDay(deadline, steps * 7);
  },

  monthly: (deadline, anchorDay, today) => {
    const [dy, dm] = deadline.split("-").map(Number);
    const [ty, tm] = today.split("-").map(Number);
    let monthsAhead = Math.max(1, (ty - dy) * 12 + (tm - dm));
    let candidate = anchoredMonthDay(dy, dm + monthsAhead, anchorDay);
    while (candidate <= deadline || candidate < today) {
      monthsAhead++;
      candidate = anchoredMonthDay(dy, dm + monthsAhead, anchorDay);
    }
    return candidate;
  },
};

export function nextDeadline(
  deadline: string,
  recurrence: Exclude<Recurrence, "none">,
  anchorDay: number,
  today: string,
): string {
  const strategy = recurrenceStrategies[recurrence];
  const next = strategy(deadline, anchorDay, today);
  if (!validDateOnly(next)) {
    throw new AppError(400, "DATE_RANGE", "Ngày kế tiếp vượt giới hạn hỗ trợ.");
  }
  return next;
}
