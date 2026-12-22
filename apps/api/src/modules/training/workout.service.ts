import { Clock } from "../../core/clock";
import { objectId } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import {
  revisionBodySchema,
  workoutCreateSchema,
  workoutUpdateSchema,
} from "./schemas";
import {
  ExerciseLookup,
  ExerciseSummary,
  LiftSet,
  StoredWorkoutSet,
  Workout,
  WorkoutRepository,
  WorkoutSetWrite,
} from "./types";
import { formatStoredWorkout } from "./workout.presenter";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy buổi tập.");

const exerciseNotFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy bài tập.");

const staleRevision = () =>
  new AppError(
    409,
    "TRAINING_CHANGED",
    "Dữ liệu tập luyện đã thay đổi. Vui lòng tải lại trước khi thao tác.",
  );

function assertUniqueExercises(items: { exerciseId: string }[]) {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.exerciseId)) {
      throw new AppError(
        400,
        "DUPLICATE_EXERCISE",
        "Một bài tập không được xuất hiện hai lần trong cùng buổi tập.",
      );
    }
    seen.add(item.exerciseId);
  }
}

/** True when both list the same exercises, sets, weights and reps in order. */
function sameExercises(
  saved: { exerciseId: string; sets: LiftSet[] }[],
  sent: { exerciseId: string; sets: LiftSet[] }[],
) {
  return (
    saved.length === sent.length &&
    saved.every(
      (e, i) =>
        e.exerciseId === sent[i].exerciseId &&
        e.sets.length === sent[i].sets.length &&
        e.sets.every(
          (s, j) =>
            s.weight === sent[i].sets[j].weight &&
            s.reps === sent[i].sets[j].reps,
        ),
    )
  );
}

function assertNotFutureDate(date: string, today: string) {
  if (date > today) {
    throw new AppError(
      400,
      "FUTURE_DATE",
      "Không được ghi dữ liệu tập luyện cho ngày trong tương lai.",
    );
  }
}

export class WorkoutService {
  constructor(
    private readonly workouts: WorkoutRepository,
    private readonly exercises: ExerciseLookup,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async create(userId: string, raw: unknown): Promise<Workout> {
    const input = workoutCreateSchema.parse(raw);
    assertUniqueExercises(input.exercises);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      assertNotFutureDate(input.date, today);

      const exerciseMap = await this.exercises.findAccessibleByIds(
        userId,
        input.exercises.map((e) => e.exerciseId),
        session,
      );

      const sets: WorkoutSetWrite[] = [];
      for (let order = 0; order < input.exercises.length; order++) {
        const item = input.exercises[order];
        const ex = exerciseMap.get(item.exerciseId);
        if (!ex) throw exerciseNotFound();

        for (let idx = 0; idx < item.sets.length; idx++) {
          const lift = item.sets[idx];
          sets.push({
            exerciseId: ex.id,
            exerciseName: ex.name,
            muscleGroup: ex.muscleGroup,
            exerciseOrder: order,
            setNumber: idx + 1,
            weight: lift.weight,
            reps: lift.reps,
            done: true,
            setType: "working",
            rpe: null,
          });
        }
      }

      const stored = await this.workouts.create(
        userId,
        {
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          plan: input.plan,
          sets,
        },
        session,
      );
      return formatStoredWorkout(stored);
    });
  }

  async get(userId: string, rawId: unknown): Promise<Workout> {
    const workoutId = objectId.parse(rawId);
    return this.transactions.run(async (session) => {
      await this.users.read(userId, session);
      const stored = await this.workouts.findById(userId, workoutId, session);
      if (!stored) throw notFound();
      return formatStoredWorkout(stored);
    });
  }

  async update(userId: string, rawId: unknown, raw: unknown): Promise<Workout> {
    const workoutId = objectId.parse(rawId);
    const input = workoutUpdateSchema.parse(raw);
    assertUniqueExercises(input.exercises);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const existing = await this.workouts.findById(userId, workoutId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      const now = this.clock.now();
      const today = todayInZone(now, user.timezone);
      assertNotFutureDate(input.date, today);

      const previousSets = new Map<string, StoredWorkoutSet>();
      const previousExercises = new Map<string, ExerciseSummary>();
      for (const oldSet of existing.sets) {
        previousSets.set(`${oldSet.exerciseId}:${oldSet.setNumber}`, oldSet);
        if (!previousExercises.has(oldSet.exerciseId)) {
          previousExercises.set(oldSet.exerciseId, {
            id: oldSet.exerciseId,
            name: oldSet.exerciseName,
            muscleGroup: oldSet.muscleGroup,
          });
        }
      }

      const liveExercises = await this.exercises.findAccessibleByIds(
        userId,
        input.exercises.map((e) => e.exerciseId),
        session,
      );

      const sets: WorkoutSetWrite[] = [];
      for (let order = 0; order < input.exercises.length; order++) {
        const item = input.exercises[order];
        const ex =
          liveExercises.get(item.exerciseId) ??
          previousExercises.get(item.exerciseId);
        if (!ex) throw exerciseNotFound();

        for (let idx = 0; idx < item.sets.length; idx++) {
          const setNumber = idx + 1;
          const lift = item.sets[idx];
          const preserved = previousSets.get(`${ex.id}:${setNumber}`);
          sets.push({
            exerciseId: ex.id,
            exerciseName: ex.name,
            muscleGroup: ex.muscleGroup,
            exerciseOrder: order,
            setNumber,
            weight: lift.weight,
            reps: lift.reps,
            done: preserved ? preserved.done : true,
            setType: preserved ? preserved.setType : "working",
            rpe: preserved ? preserved.rpe : null,
          });
        }
      }

      // A new programme label alone is not an edit of what was done.
      const before = formatStoredWorkout(existing);
      const changed =
        before.date !== input.date ||
        before.durationMinutes !== input.durationMinutes ||
        before.notes !== input.notes ||
        !sameExercises(before.exercises, input.exercises);

      const stored = await this.workouts.replace(
        userId,
        workoutId,
        {
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          nextRevision: existing.revision + 1,
          plan: input.plan,
          editedAt: changed ? now : (existing.editedAt ?? null),
          sets,
        },
        now,
        session,
      );
      return formatStoredWorkout(stored);
    });
  }

  async remove(userId: string, rawId: unknown, raw: unknown): Promise<void> {
    const workoutId = objectId.parse(rawId);
    const input = revisionBodySchema.parse(raw);

    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.workouts.findById(userId, workoutId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      await this.workouts.softDelete(
        userId,
        workoutId,
        existing.revision + 1,
        this.clock.now(),
        session,
      );
    });
  }
}
