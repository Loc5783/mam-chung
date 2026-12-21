import type { ClientSession } from "mongoose";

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
