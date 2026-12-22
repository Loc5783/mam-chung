import type { ClientSession } from "mongoose";

export type Range = "30d" | "90d" | "1y" | "all";

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  isSystem: boolean;
};

export type LiftSet = {
  weight: number;
  reps: number;
};

/** A week (1 to 5) and day (1 is Monday) of the programme. */
export type PlanSlot = { week: number; day: number };

export type PlanLogEntry = PlanSlot & { workoutId: string; date: string };

export type WorkoutExercise = {
  exerciseId: string;
  name: string;
  sets: LiftSet[];
};

export type Workout = {
  id: string;
  kind: "strength";
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  exercises: WorkoutExercise[];
  /** The programme week and day it follows, or null. */
  plan: PlanSlot | null;
  /** When its numbers were last changed, or null if never. */
  editedAt: string | null;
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
  /** When its numbers were last changed, or null if never. */
  editedAt: string | null;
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

export type BodyWeightEntry = {
  date: string;
} & Partial<Record<BodyMeasure, number>>;

/** Null clears a number; one left out stays as it was. */
export type BodyWeightInput = Partial<Record<BodyMeasure, number | null>>;

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

export type TrainingItem = Workout | Run;

export type TrainingSummary = {
  sessionsThisWeek: number;
  last: TrainingItem | null;
};

export type StrengthPoint = {
  date: string;
  weight: number;
  reps: number;
};

/** A set with its estimated one-rep max (Epley, kg, 0 without weight). */
export type StrengthLift = StrengthPoint & { e1rm: number };

export type StrengthProgress = {
  exerciseId: string;
  name: string;
  /** Each day's heaviest set, with that day's best estimate. */
  points: StrengthLift[];
  record: StrengthPoint | null;
  /** The set with the best estimate ever, or null without weight. */
  bestE1rm: StrengthLift | null;
};

/** A counted set: done, not a warm-up, in a workout that still exists. */
export type CountedSet = {
  date: string;
  sessionId: string;
  muscleGroup: string;
  weight: number;
  reps: number;
};

export type TrainingWeek = {
  /** Monday of the week. */
  week: string;
  sessions: number;
  sets: number;
  /** Kilograms times reps. */
  volume: number;
  /** Only groups with sets, most sets first. */
  groups: { group: string; sets: number; volume: number }[];
};

export type WeeklyTraining = { weeks: TrainingWeek[] };

export type RunningPoint = {
  date: string;
  distanceKm: number;
  paceSecondsPerKm: number;
};

export type RunningProgress = {
  points: RunningPoint[];
  longest: Run | null;
  totalRuns: number;
  totalDistanceKm: number;
};

export type LastExercisePerformance = {
  date: string | null;
  sets: LiftSet[];
};

export type SetType = "warmup" | "working" | "dropset" | "failure";

export type ExerciseSummary = {
  id: string;
  name: string;
  muscleGroup: string;
};

export type ExerciseOwnerRecord = ExerciseSummary & {
  userId: string | null;
};

export interface ExerciseRepository {
  listForUser(userId: string, session: ClientSession): Promise<Exercise[]>;
  create(
    userId: string,
    input: { name: string; muscleGroup: string },
    session: ClientSession,
  ): Promise<Exercise>;
  findActiveById(
    exerciseId: string,
    session: ClientSession,
  ): Promise<ExerciseOwnerRecord | null>;
  softDelete(exerciseId: string, session: ClientSession): Promise<void>;
  findLastCompletedSets(
    userId: string,
    exerciseId: string,
    excludeWorkoutId: string | undefined,
    session: ClientSession,
  ): Promise<LastExercisePerformance>;
}

export interface ExerciseLookup {
  findAccessibleByIds(
    userId: string,
    exerciseIds: string[],
    session: ClientSession,
  ): Promise<Map<string, ExerciseSummary>>;
}

export type StoredWorkoutSet = {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  exerciseOrder: number | null;
  setNumber: number;
  weight: number;
  reps: number;
  done: boolean;
  setType: SetType;
  rpe: number | null;
};

export type WorkoutSetWrite = {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  exerciseOrder: number;
  setNumber: number;
  weight: number;
  reps: number;
  done: boolean;
  setType: SetType;
  rpe: number | null;
};

export type StoredWorkout = {
  id: string;
  date: string;
  durationMinutes: number | null;
  notes: string;
  revision: number;
  sets: StoredWorkoutSet[];
  /** Missing on workouts saved before these fields existed. */
  plan?: PlanSlot | null;
  editedAt?: Date | null;
};

export interface WorkoutRepository {
  create(
    userId: string,
    input: {
      date: string;
      durationMinutes: number | null;
      notes: string;
      plan: PlanSlot | null;
      sets: WorkoutSetWrite[];
    },
    session: ClientSession,
  ): Promise<StoredWorkout>;
  findById(
    userId: string,
    workoutId: string,
    session: ClientSession,
  ): Promise<StoredWorkout | null>;
  replace(
    userId: string,
    workoutId: string,
    input: {
      date: string;
      durationMinutes: number | null;
      notes: string;
      nextRevision: number;
      plan: PlanSlot | null;
      editedAt: Date | null;
      sets: WorkoutSetWrite[];
    },
    now: Date,
    session: ClientSession,
  ): Promise<StoredWorkout>;
  softDelete(
    userId: string,
    workoutId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void>;
}

export interface RunRepository {
  create(
    userId: string,
    input: {
      date: string;
      distanceKm: number;
      durationSeconds: number;
      paceSecondsPerKm: number;
      notes: string;
    },
    session: ClientSession,
  ): Promise<Run>;
  findById(
    userId: string,
    runId: string,
    session: ClientSession,
  ): Promise<Run | null>;
  update(
    userId: string,
    runId: string,
    input: {
      date: string;
      distanceKm: number;
      durationSeconds: number;
      paceSecondsPerKm: number;
      notes: string;
      nextRevision: number;
      editedAt: Date | null;
    },
    session: ClientSession,
  ): Promise<Run>;
  softDelete(
    userId: string,
    runId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void>;
}

export type StoredBodyMetric = {
  id: string;
  revision: number;
};

export interface BodyWeightRepository {
  list(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<BodyWeightEntry[]>;
  findByDate(
    userId: string,
    date: string,
    session: ClientSession,
  ): Promise<StoredBodyMetric | null>;
  upsert(
    userId: string,
    date: string,
    input: BodyWeightInput,
    existing: StoredBodyMetric | null,
    session: ClientSession,
  ): Promise<BodyWeightEntry>;
  softDelete(
    userId: string,
    metricId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void>;
}

export interface TrainingHistoryRepository {
  historyPage(
    userId: string,
    page: number,
    limit: number,
    session: ClientSession,
  ): Promise<{ items: TrainingItem[]; total: number }>;
  summary(
    userId: string,
    weekStart: string,
    today: string,
    session: ClientSession,
  ): Promise<TrainingSummary>;
  /** Workouts that follow the programme, oldest first. */
  planLog(userId: string, session: ClientSession): Promise<PlanLogEntry[]>;
}

export interface ProgressRepository {
  findAccessibleExercise(
    userId: string,
    exerciseId: string,
    session: ClientSession,
  ): Promise<ExerciseSummary | null>;
  listQualifyingStrengthSets(
    userId: string,
    exerciseId: string,
    today: string,
    session: ClientSession,
  ): Promise<StrengthPoint[]>;
  listRunsInRange(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<Run[]>;
  listSetsInRange(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<CountedSet[]>;
}
