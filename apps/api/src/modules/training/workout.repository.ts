import { ClientSession } from "mongoose";
import { TrainingSession, TrainingSet } from "./models";
import {
  PlanSlot,
  SetType,
  StoredWorkout,
  StoredWorkoutSet,
  WorkoutRepository,
  WorkoutSetWrite,
} from "./types";

export const toStoredSet = (
  doc: InstanceType<typeof TrainingSet>,
): StoredWorkoutSet => ({
  exerciseId: doc.exerciseId.toString(),
  exerciseName: doc.exerciseName,
  muscleGroup: doc.muscleGroup,
  exerciseOrder: doc.exerciseOrder ?? null,
  setNumber: doc.setNumber,
  weight: doc.weight,
  reps: doc.reps,
  done: doc.done ?? true,
  setType: (doc.setType ?? "working") as SetType,
  rpe: doc.rpe ?? null,
});

/** Both numbers, or no programme slot at all. */
export const planOf = (doc: {
  planWeek?: number | null;
  planDay?: number | null;
}): PlanSlot | null =>
  doc.planWeek && doc.planDay ? { week: doc.planWeek, day: doc.planDay } : null;

export class MongoWorkoutRepository implements WorkoutRepository {
  async create(
    userId: string,
    input: {
      date: string;
      durationMinutes: number | null;
      notes: string;
      plan: PlanSlot | null;
      sets: WorkoutSetWrite[];
    },
    session: ClientSession,
  ): Promise<StoredWorkout> {
    const [header] = await TrainingSession.create(
      [
        {
          userId,
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          revision: 0,
          planWeek: input.plan?.week ?? null,
          planDay: input.plan?.day ?? null,
        },
      ],
      { session },
    );
    const sessionId = header.id as string;

    const createdSets = await TrainingSet.create(
      input.sets.map((s) => ({
        userId,
        sessionId,
        exerciseId: s.exerciseId,
        exerciseName: s.exerciseName,
        muscleGroup: s.muscleGroup,
        exerciseOrder: s.exerciseOrder,
        setNumber: s.setNumber,
        weight: s.weight,
        reps: s.reps,
        done: s.done,
        setType: s.setType,
        rpe: s.rpe,
      })),
      { session, ordered: true },
    );

    return {
      id: sessionId,
      date: input.date,
      durationMinutes: input.durationMinutes,
      notes: input.notes,
      revision: 0,
      plan: input.plan,
      editedAt: null,
      sets: createdSets.map(toStoredSet),
    };
  }

  async findById(
    userId: string,
    workoutId: string,
    session: ClientSession,
  ): Promise<StoredWorkout | null> {
    const w = await TrainingSession.findOne({
      _id: workoutId,
      userId,
      deletedAt: null,
    }).session(session);
    if (!w) return null;

    const sets = await TrainingSet.find({
      userId,
      sessionId: w._id,
      deletedAt: null,
    })
      .sort({ createdAt: 1, _id: 1 })
      .session(session);

    return {
      id: w.id as string,
      date: w.date,
      durationMinutes: w.durationMinutes ?? null,
      notes: w.notes ?? "",
      revision: w.revision ?? 0,
      plan: planOf(w),
      editedAt: w.editedAt ?? null,
      sets: sets.map(toStoredSet),
    };
  }

  async replace(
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
  ): Promise<StoredWorkout> {
    await TrainingSet.updateMany(
      { userId, sessionId: workoutId, deletedAt: null },
      { $set: { deletedAt: now }, $inc: { revision: 1 } },
      { session },
    );

    const createdSets = await TrainingSet.create(
      input.sets.map((s) => ({
        userId,
        sessionId: workoutId,
        exerciseId: s.exerciseId,
        exerciseName: s.exerciseName,
        muscleGroup: s.muscleGroup,
        exerciseOrder: s.exerciseOrder,
        setNumber: s.setNumber,
        weight: s.weight,
        reps: s.reps,
        done: s.done,
        setType: s.setType,
        rpe: s.rpe,
      })),
      { session, ordered: true },
    );

    await TrainingSession.updateOne(
      { _id: workoutId, userId, deletedAt: null },
      {
        $set: {
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          revision: input.nextRevision,
          planWeek: input.plan?.week ?? null,
          planDay: input.plan?.day ?? null,
          editedAt: input.editedAt,
        },
      },
      { session },
    );

    return {
      id: workoutId,
      date: input.date,
      durationMinutes: input.durationMinutes,
      notes: input.notes,
      revision: input.nextRevision,
      plan: input.plan,
      editedAt: input.editedAt,
      sets: createdSets.map(toStoredSet),
    };
  }

  async softDelete(
    userId: string,
    workoutId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void> {
    await TrainingSession.updateOne(
      { _id: workoutId, userId, deletedAt: null },
      { $set: { deletedAt: now, revision: nextRevision } },
      { session },
    );
    await TrainingSet.updateMany(
      { userId, sessionId: workoutId, deletedAt: null },
      { $set: { deletedAt: now }, $inc: { revision: 1 } },
      { session },
    );
  }
}
