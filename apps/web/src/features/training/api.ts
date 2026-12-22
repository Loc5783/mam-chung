import { useQuery } from "@tanstack/react-query";
import { formatDay, todayIn } from "../../lib/day";
import { formatNumber, formatPace } from "../../lib/format";
import { getData, useKey } from "../../lib/query";
import { Activity, Exercise, LiftSet, TrainingSummary } from "./types";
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
export const activityTitle = (item: Activity) =>
  item.kind === "run"
    ? `Chạy ${formatNumber(item.distanceKm)} km · ${formatPace(item.paceSecondsPerKm)}`
    : item.exercises.map((e) => e.name).join(", ");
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
