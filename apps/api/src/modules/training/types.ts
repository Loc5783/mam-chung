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

export type BodyWeightEntry = {
  date: string;
  weight: number;
};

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

export type StrengthProgress = {
  exerciseId: string;
  name: string;
  points: StrengthPoint[];
  record: StrengthPoint | null;
};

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
};

export interface WorkoutRepository {
  createSessionHeader?(
    userId: string,
    input: { date: string; durationMinutes: number | null; notes: string },
    session: ClientSession,
  ): Promise<string>;
  create(
    userId: string,
    input: {
      sessionId?: string;
      date: string;
      durationMinutes: number | null;
      notes: string;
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
  date: string;
  weight: number | null;
  hasOtherMeasurements: boolean;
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
  upsertWeight(
    userId: string,
    date: string,
    weight: number,
    existing: StoredBodyMetric | null,
    session: ClientSession,
  ): Promise<BodyWeightEntry>;
  clearWeight(
    userId: string,
    metricId: string,
    nextRevision: number,
    session: ClientSession,
  ): Promise<void>;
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
}
