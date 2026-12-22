import { shiftDay } from "../../lib/day";

/** The line under the home title, from today's tasks left (overdue too) and done. */
export function cheerLine({
  left,
  done,
  trainedToday,
}: {
  left: number;
  done: number;
  trainedToday: boolean;
}) {
  if (left === 0)
    return done === 0
      ? "Hôm nay chưa có việc nào. Thêm một việc nhé! 🌱"
      : "Xuất sắc! Xong hết việc hôm nay rồi, nghỉ ngơi thôi! 🎉";
  if (done === 0)
    return trainedToday
      ? `Hôm nay tập xong rồi, xử nốt ${left} việc nhé! 💪`
      : `Hôm nay có ${left} việc, cùng làm nhé! 💪`;
  if (left <= 2)
    return `Sắp về đích rồi! Chỉ còn đúng ${left} việc nữa thôi 🔥`;
  return `Quá mượt! Đã xong ${done} việc, còn ${left} việc nữa nhé ✨`;
}

/**
 * Days in a row with at least one task finished, counted back from today, or
 * from yesterday while nothing is finished yet today.
 */
export function streakDays(
  days: { date: string; done: number }[],
  today: string,
) {
  const finished = new Set(days.filter((d) => d.done > 0).map((d) => d.date));
  let day = finished.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (finished.has(day)) {
    count++;
    day = shiftDay(day, -1);
  }
  return count;
}
