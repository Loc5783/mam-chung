import { useQuery } from "@tanstack/react-query";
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
