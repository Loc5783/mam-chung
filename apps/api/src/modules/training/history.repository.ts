import { ClientSession, Types } from "mongoose";
import { TrainingRun, TrainingSession, TrainingSet } from "./models";
import { toRunDto } from "./run.repository";
import {
  PlanLogEntry,
  StoredWorkoutSet,
  TrainingHistoryRepository,
  TrainingItem,
  TrainingSummary,
} from "./types";
import { formatStoredWorkout } from "./workout.presenter";
import { planOf, toStoredSet } from "./workout.repository";

type HistoryKey = {
  _id: Types.ObjectId;
  date: string;
  createdAt: Date;
  kind: TrainingItem["kind"];
};

type HistoryFilter = {
  userId: Types.ObjectId;
  deletedAt: null;
  date?: { $gte?: string; $lte: string };
};

const activeFor = (userId: string): HistoryFilter => ({
  userId: new Types.ObjectId(userId),
  deletedAt: null,
});

const newestFirst = (a: HistoryKey, b: HistoryKey) =>
  b.date.localeCompare(a.date) ||
  b.createdAt.getTime() - a.createdAt.getTime() ||
  b._id.toString().localeCompare(a._id.toString());

const keyStages = (
  filter: HistoryFilter,
  kind: TrainingItem["kind"],
  limit: number,
) => [
  { $match: filter },
  { $sort: { date: -1 as const, createdAt: -1 as const, _id: -1 as const } },
  { $limit: limit },
  { $project: { date: 1, createdAt: 1, kind: { $literal: kind } } },
];

export class MongoTrainingHistoryRepository implements TrainingHistoryRepository {
  async historyPage(
    userId: string,
    page: number,
    limit: number,
    session: ClientSession,
  ): Promise<{ items: TrainingItem[]; total: number }> {
    const filter = activeFor(userId);
    return {
      total: await this.count(filter, session),
      items: await this.newest(filter, (page - 1) * limit, limit, session),
    };
  }

  async summary(
    userId: string,
    weekStart: string,
    today: string,
    session: ClientSession,
  ): Promise<TrainingSummary> {
    const active = activeFor(userId);
    const sessionsThisWeek = await this.count(
      { ...active, date: { $gte: weekStart, $lte: today } },
      session,
    );
    const [last] = await this.newest(
      { ...active, date: { $lte: today } },
      0,
      1,
      session,
    );
    return { sessionsThisWeek, last: last ?? null };
  }

  async planLog(
    userId: string,
    session: ClientSession,
  ): Promise<PlanLogEntry[]> {
    const rows = await TrainingSession.find({
      ...activeFor(userId),
      planWeek: { $ne: null },
      planDay: { $ne: null },
    })
      .sort({ date: 1, createdAt: 1, _id: 1 })
      .select({ date: 1, planWeek: 1, planDay: 1 })
      .session(session);
    return rows.map((row) => ({
      workoutId: row.id as string,
      date: row.date,
      week: row.planWeek!,
      day: row.planDay!,
    }));
  }

  private async count(filter: HistoryFilter, session: ClientSession) {
    const workouts =
      await TrainingSession.countDocuments(filter).session(session);
    const runs = await TrainingRun.countDocuments(filter).session(session);
    return workouts + runs;
  }

  private async newest(
    filter: HistoryFilter,
    skip: number,
    limit: number,
    session: ClientSession,
  ): Promise<TrainingItem[]> {
    // MongoDB forbids $unionWith in a transaction, so take the sort keys that
    // can reach this page from each collection and load full items afterwards.
    const reach = skip + limit;
    const workoutKeys = await TrainingSession.aggregate<HistoryKey>(
      keyStages(filter, "strength", reach),
    ).session(session);
    const runKeys = await TrainingRun.aggregate<HistoryKey>(
      keyStages(filter, "run", reach),
    ).session(session);
    const keys = [...workoutKeys, ...runKeys]
      .sort(newestFirst)
      .slice(skip, reach);

    const idsOf = (kind: TrainingItem["kind"]) =>
      keys.filter((key) => key.kind === kind).map((key) => key._id);
    const items = new Map<string, TrainingItem>();
    for (const item of [
      ...(await this.workouts(filter.userId, idsOf("strength"), session)),
      ...(await this.runs(filter.userId, idsOf("run"), session)),
    ])
      items.set(item.id, item);
    return keys.map((key) => items.get(key._id.toString())!);
  }

  private async workouts(
    userId: Types.ObjectId,
    ids: Types.ObjectId[],
    session: ClientSession,
  ): Promise<TrainingItem[]> {
    if (ids.length === 0) return [];
    const headers = await TrainingSession.find({
      _id: { $in: ids },
      userId,
    }).session(session);
    const sets = await TrainingSet.find({
      userId,
      sessionId: { $in: ids },
      deletedAt: null,
    })
      .sort({ createdAt: 1, _id: 1 })
      .session(session);

    const setsByWorkout = new Map<string, StoredWorkoutSet[]>();
    for (const set of sets) {
      const workoutId = set.sessionId.toString();
      const bucket = setsByWorkout.get(workoutId) ?? [];
      bucket.push(toStoredSet(set));
      setsByWorkout.set(workoutId, bucket);
    }
    return headers.map((header) =>
      formatStoredWorkout({
        id: header.id as string,
        date: header.date,
        durationMinutes: header.durationMinutes ?? null,
        notes: header.notes ?? "",
        revision: header.revision ?? 0,
        plan: planOf(header),
        editedAt: header.editedAt ?? null,
        sets: setsByWorkout.get(header.id as string) ?? [],
      }),
    );
  }

  private async runs(
    userId: Types.ObjectId,
    ids: Types.ObjectId[],
    session: ClientSession,
  ): Promise<TrainingItem[]> {
    if (ids.length === 0) return [];
    const rows = await TrainingRun.find({
      _id: { $in: ids },
      userId,
    }).session(session);
    return rows.map(toRunDto);
  }
}
