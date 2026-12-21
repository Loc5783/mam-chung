import { ClientSession } from "mongoose";
import { TrainingExercise, TrainingSession, TrainingSet } from "./models";
import {
  Exercise,
  ExerciseLookup,
  ExerciseOwnerRecord,
  ExerciseRepository,
  ExerciseSummary,
  LastExercisePerformance,
} from "./types";

const toExerciseDto = (
  doc: InstanceType<typeof TrainingExercise>,
): Exercise => ({
  id: doc.id as string,
  name: doc.name,
  muscleGroup: doc.muscleGroup,
  isSystem: doc.userId === null,
});

export class MongoExerciseRepository
  implements ExerciseRepository, ExerciseLookup
{
  async listForUser(
    userId: string,
    session: ClientSession,
  ): Promise<Exercise[]> {
    const rows = await TrainingExercise.find({
      deletedAt: null,
      $or: [{ userId: null }, { userId }],
    })
      .sort({ name: 1, _id: 1 })
      .session(session);
    return rows.map(toExerciseDto);
  }

  async create(
    userId: string,
    input: { name: string; muscleGroup: string },
    session: ClientSession,
  ): Promise<Exercise> {
    const [doc] = await TrainingExercise.create(
      [
        {
          userId,
          systemKey: null,
          name: input.name,
          muscleGroup: input.muscleGroup,
          deletedAt: null,
        },
      ],
      { session },
    );
    return toExerciseDto(doc);
  }

  async findActiveById(
    exerciseId: string,
    session: ClientSession,
  ): Promise<ExerciseOwnerRecord | null> {
    const doc = await TrainingExercise.findOne({
      _id: exerciseId,
      deletedAt: null,
    }).session(session);
    if (!doc) return null;
    return {
      id: doc.id as string,
      name: doc.name,
      muscleGroup: doc.muscleGroup,
      userId: doc.userId ? doc.userId.toString() : null,
    };
  }

  async softDelete(exerciseId: string, session: ClientSession): Promise<void> {
    await TrainingExercise.updateOne(
      { _id: exerciseId, deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { session },
    );
  }

  async findAccessibleByIds(
    userId: string,
    exerciseIds: string[],
    session: ClientSession,
  ): Promise<Map<string, ExerciseSummary>> {
    if (exerciseIds.length === 0) return new Map();
    const rows = await TrainingExercise.find({
      _id: { $in: exerciseIds },
      deletedAt: null,
      $or: [{ userId: null }, { userId }],
    }).session(session);
    return new Map(
      rows.map((doc) => [
        doc.id as string,
        {
          id: doc.id as string,
          name: doc.name,
          muscleGroup: doc.muscleGroup,
        },
      ]),
    );
  }

  async findLastCompletedSets(
    userId: string,
    exerciseId: string,
    excludeWorkoutId: string | undefined,
    session: ClientSession,
  ): Promise<LastExercisePerformance> {
    const sessionIds = await TrainingSet.distinct("sessionId", {
      userId,
      exerciseId,
      deletedAt: null,
      done: { $ne: false },
      ...(excludeWorkoutId ? { sessionId: { $ne: excludeWorkoutId } } : {}),
    }).session(session);

    if (sessionIds.length === 0) {
      return { date: null, sets: [] };
    }

    const latestSession = await TrainingSession.findOne({
      _id: { $in: sessionIds },
      userId,
      deletedAt: null,
    })
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .session(session);

    if (!latestSession) {
      return { date: null, sets: [] };
    }

    const sets = await TrainingSet.find({
      userId,
      sessionId: latestSession._id,
      exerciseId,
      deletedAt: null,
      done: { $ne: false },
    })
      .sort({ setNumber: 1, _id: 1 })
      .session(session);

    return {
      date: latestSession.date,
      sets: sets.map((s) => ({ weight: s.weight, reps: s.reps })),
    };
  }
}
