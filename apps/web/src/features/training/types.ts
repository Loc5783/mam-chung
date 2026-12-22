export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  isSystem: boolean;
};
export type LiftSet = { weight: number; reps: number };
/** A week (1 to 5) and day (1 is Monday) of the programme. */
export type PlanSlot = { week: number; day: number };
export type PlanLogEntry = PlanSlot & { workoutId: string; date: string };
export type Workout = {
  id: string;
  kind: "strength";
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  exercises: { exerciseId: string; name: string; sets: LiftSet[] }[];
  plan: PlanSlot | null;
  /** When its numbers were last changed. */
  editedAt: string | null;
};
/** A run logged before running left the web. The server may still send one; the web skips it. */
export type Run = { id: string; kind: "run"; date: string };
export type Activity = Workout | Run;
export type LastResult = { date: string | null; sets: LiftSet[] };
export type Range = "30d" | "90d" | "1y" | "all";
/** A set with its estimated one-rep max in kg (0 without weight). */
export type StrengthLift = LiftSet & { date: string; e1rm: number };
export type StrengthProgress = {
  exerciseId: string;
  name: string;
  /** Each day's heaviest set, with that day's best estimate. */
  points: StrengthLift[];
  record: (LiftSet & { date: string }) | null;
  bestE1rm: StrengthLift | null;
};
export type TrainingWeek = {
  /** Monday of the week. */
  week: string;
  sessions: number;
  sets: number;
  /** Kilograms times reps. */
  volume: number;
  groups: { group: string; sets: number; volume: number }[];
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
