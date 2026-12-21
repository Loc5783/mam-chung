import { ClientSession } from "mongoose";
import { TrainingSession, TrainingSet } from "./models";
import {
  SetType,
  StoredWorkout,
  StoredWorkoutSet,
  WorkoutRepository,
  WorkoutSetWrite,
} from "./types";

const toStoredSet = (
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

export class MongoWorkoutRepository implements WorkoutRepository {
  async createSessionHeader(
    userId: string,
    input: { date: string; durationMinutes: number | null; notes: string },
    session: ClientSession,
  ): Promise<string> {
    const [createdSession] = await TrainingSession.create(
      [
        {
          userId,
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          revision: 0,
        },
      ],
      { session },
    );
    return createdSession.id as string;
  }

  async create(
    userId: string,
    input: {
      sessionId?: string;
      date: string;
      durationMinutes: number | null;
      notes: string;
      sets: WorkoutSetWrite[];
    },
    session: ClientSession,
  ): Promise<StoredWorkout> {
    const sessionId =
      input.sessionId ??
      (await this.createSessionHeader(
        userId,
        {
          date: input.date,
          durationMinutes: input.durationMinutes,
          notes: input.notes,
        },
        session,
      ));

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
