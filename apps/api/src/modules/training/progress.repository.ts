import { ClientSession } from "mongoose";
import {
  TrainingExercise,
  TrainingRun,
  TrainingSession,
  TrainingSet,
} from "./models";
import { toRunDto } from "./run.repository";
import {
  CountedSet,
  ExerciseSummary,
  ProgressRepository,
  Run,
  StrengthPoint,
} from "./types";

export class MongoProgressRepository implements ProgressRepository {
  async findAccessibleExercise(
    userId: string,
    exerciseId: string,
    session: ClientSession,
  ): Promise<ExerciseSummary | null> {
    const doc = await TrainingExercise.findOne({
      _id: exerciseId,
      deletedAt: null,
      $or: [{ userId: null }, { userId }],
    }).session(session);
    if (!doc) return null;
    return {
      id: doc.id as string,
      name: doc.name,
      muscleGroup: doc.muscleGroup,
    };
  }

  async listQualifyingStrengthSets(
    userId: string,
    exerciseId: string,
    today: string,
    session: ClientSession,
  ): Promise<StrengthPoint[]> {
    const sets = await TrainingSet.find({
      userId,
      exerciseId,
      deletedAt: null,
      done: { $ne: false },
      setType: { $ne: "warmup" },
    })
      .select({ sessionId: 1, weight: 1, reps: 1 })
      .session(session);

    if (sets.length === 0) return [];

    const uniqueSessionIds = [
      ...new Set(sets.map((s) => s.sessionId.toString())),
    ];
    const sessions = await TrainingSession.find({
      _id: { $in: uniqueSessionIds },
      userId,
      deletedAt: null,
      date: { $lte: today },
    })
      .select({ date: 1 })
      .session(session);

    const sessionDates = new Map(sessions.map((w) => [w.id as string, w.date]));

    const points: StrengthPoint[] = [];
    for (const s of sets) {
      const date = sessionDates.get(s.sessionId.toString());
      if (date) {
        points.push({ date, weight: s.weight, reps: s.reps });
      }
    }
    return points;
  }

  async listSetsInRange(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<CountedSet[]> {
    const workouts = await TrainingSession.find({
      userId,
      deletedAt: null,
      date: { ...(from ? { $gte: from } : {}), $lte: to },
    })
      .select({ date: 1 })
      .session(session);
    if (workouts.length === 0) return [];

    const dates = new Map(workouts.map((w) => [w.id as string, w.date]));
    const sets = await TrainingSet.find({
      userId,
      sessionId: { $in: [...dates.keys()] },
      deletedAt: null,
      done: { $ne: false },
      setType: { $ne: "warmup" },
    })
      .select({ sessionId: 1, muscleGroup: 1, weight: 1, reps: 1 })
      .session(session);
    return sets.map((s) => ({
      date: dates.get(s.sessionId.toString())!,
      sessionId: s.sessionId.toString(),
      muscleGroup: s.muscleGroup,
      weight: s.weight,
      reps: s.reps,
    }));
  }

  async listRunsInRange(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<Run[]> {
    const rows = await TrainingRun.find({
      userId,
      deletedAt: null,
      date: {
        ...(from ? { $gte: from } : {}),
        $lte: to,
      },
    })
      .sort({ date: 1, createdAt: 1, _id: 1 })
      .session(session);

    return rows.map(toRunDto);
  }
}
