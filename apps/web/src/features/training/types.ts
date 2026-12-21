export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  isSystem: boolean;
};
export type LiftSet = { weight: number; reps: number };
export type Workout = {
  id: string;
  kind: "strength";
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  exercises: { exerciseId: string; name: string; sets: LiftSet[] }[];
};
export type Run = {
  id: string;
  kind: "run";
  date: string;
  distanceKm: number;
  durationSeconds: number;
  paceSecondsPerKm: number;
  notes: string;
  revision: number;
};
export type Activity = Workout | Run;
export type LastResult = { date: string | null; sets: LiftSet[] };
export type Range = "30d" | "90d" | "1y" | "all";
export type StrengthProgress = {
  exerciseId: string;
  name: string;
  points: (LiftSet & { date: string })[];
  record: (LiftSet & { date: string }) | null;
};
export type RunningProgress = {
  points: { date: string; distanceKm: number; paceSecondsPerKm: number }[];
  longest: Run | null;
  totalRuns: number;
  totalDistanceKm: number;
};
export type BodyMeasure =
  | "weight"
  | "waist"
  | "chest"
  | "shoulders"
  | "hips"
  | "arm"
  | "thigh"
  | "calf";
export type BodyEntry = { date: string } & Partial<Record<BodyMeasure, number>>;
export type TrainingSummary = {
  sessionsThisWeek: number;
  last: Activity | null;
};
