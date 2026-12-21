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
  StoredWorkout,
  StoredWorkoutSet,
  Workout,
  WorkoutExercise,
  WorkoutRepository,
  WorkoutSetWrite,
} from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy buổi tập.");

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

function assertNotFutureDate(date: string, today: string) {
  if (date > today) {
    throw new AppError(
      400,
      "FUTURE_DATE",
      "Không được ghi dữ liệu tập luyện cho ngày trong tương lai.",
    );
  }
}

export function formatStoredWorkout(stored: StoredWorkout): Workout {
  const groups = new Map<
    string,
    { order: number; name: string; sets: StoredWorkoutSet[] }
  >();
  let fallbackOrder = 0;

  for (const set of stored.sets) {
    let group = groups.get(set.exerciseId);
    if (!group) {
      group = {
        order: set.exerciseOrder ?? 1000000 + fallbackOrder++,
        name: set.exerciseName,
        sets: [],
      };
      groups.set(set.exerciseId, group);
    } else if (set.exerciseOrder !== null && set.exerciseOrder < group.order) {
      group.order = set.exerciseOrder;
    }
    group.sets.push(set);
  }

  const exercises: WorkoutExercise[] = [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order)
    .map(([exerciseId, group]) => ({
      exerciseId,
      name: group.name,
      sets: [...group.sets]
        .sort((a, b) => a.setNumber - b.setNumber)
        .map((s) => ({ weight: s.weight, reps: s.reps })),
    }));

  return {
    id: stored.id,
    kind: "strength",
    date: stored.date,
    durationMinutes: stored.durationMinutes,
    notes: stored.notes,
    revision: stored.revision,
    exercises,
  };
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

      const sessionId = this.workouts.createSessionHeader
        ? await this.workouts.createSessionHeader(
            userId,
            {
              date: input.date,
              durationMinutes: input.durationMinutes,
              notes: input.notes,
            },
            session,
          )
        : undefined;

      const exerciseMap = await this.exercises.findAccessibleByIds(
        userId,
        input.exercises.map((e) => e.exerciseId),
        session,
      );

      const sets: WorkoutSetWrite[] = [];
      for (let order = 0; order < input.exercises.length; order++) {
        const item = input.exercises[order];
        const ex = exerciseMap.get(item.exerciseId);
        if (!ex) throw notFound();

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
          sessionId,
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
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
        if (!ex) throw notFound();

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

      const stored = await this.workouts.replace(
        userId,
        workoutId,
        {
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          nextRevision: existing.revision + 1,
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
