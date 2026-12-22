import { useQuery } from "@tanstack/react-query";
import { formatDay, shiftDay, shortDay, todayIn } from "../../lib/day";
import { formatNumber } from "../../lib/format";
import { getData, useKey } from "../../lib/query";
import { mondayOf } from "./planWeek";
import { Exercise, LiftSet, TrainingSummary, Workout } from "./types";
export const trainingData = ["training"];
export const muscleGroups = [
  "Ngực",
  "Lưng",
  "Chân",
  "Vai",
  "Tay",
  "Bụng",
  "Toàn thân",
];
export function useTraining<T>(path: string, params?: object, enabled = true) {
  const key = useKey("training");
  return useQuery({
    queryKey: key(path, params),
    queryFn: () => getData<T>(`/training/${path}`, params),
    enabled,
  });
}
export const useExercises = () =>
  useTraining<{ items: Exercise[] }>("exercises");
export const useTrainingSummary = () => useTraining<TrainingSummary>("summary");
export const formatSet = ({ weight, reps }: LiftSet) =>
  (weight ? `${formatNumber(weight)} kg × ${reps}` : `${reps} lần`)
    // Non-breaking, so a set never splits across two lines.
    .replaceAll(" ", "\u00a0");
export const workoutTitle = (workout: Workout) =>
  workout.exercises.map((e) => e.name).join(", ");
/** "21/12 – 27/12" for the week that starts on that Monday. */
export const weekLabel = (monday: string) =>
  `${shortDay(monday)} – ${shortDay(shiftDay(monday, 6))}`;
export const formatKg = (kg: number) => `${formatNumber(Math.round(kg))} kg`;
/** A Monday-to-Sunday week of the history, with its sets and kg × reps. */
export type HistoryWeek = {
  monday: string;
  workouts: Workout[];
  sets: number;
  volume: number;
};
/** Groups workouts by week, keeping their order (newest first). */
export function historyWeeks(workouts: Workout[]) {
  const weeks = new Map<string, HistoryWeek>();
  for (const workout of workouts) {
    const monday = mondayOf(workout.date);
    const week = weeks.get(monday) ?? {
      monday,
      workouts: [],
      sets: 0,
      volume: 0,
    };
    weeks.set(monday, week);
    week.workouts.push(workout);
    for (const { sets } of workout.exercises)
      for (const set of sets) {
        week.sets += 1;
        week.volume += set.weight * set.reps;
      }
  }
  return [...weeks.values()];
}
export function weekTitle(monday: string, today: string) {
  const ago = (Date.parse(mondayOf(today)) - Date.parse(monday)) / 604800000;
  const label = weekLabel(monday);
  if (ago === 0) return `Tuần này · ${label}`;
  if (ago === 1) return `Tuần trước · ${label}`;
  return label;
}
export const weekSummary = (week: HistoryWeek) =>
  `${week.workouts.length} buổi · ${week.sets} hiệp · ${formatKg(week.volume)}`;
/** "Đã sửa 14:05" for an edit made today, otherwise "Đã sửa 21/12/2026". */
export function editedLabel(iso: string, timeZone: string, today: string) {
  const at = new Date(iso);
  const day = todayIn(timeZone, at);
  if (day !== today) return `Đã sửa ${formatDay(day)}`;
  const time = new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);
  return `Đã sửa ${time}`;
}
