import { ClientSession } from "mongoose";
import { TrainingBodyMetric } from "./models";
import {
  BodyWeightEntry,
  BodyWeightRepository,
  StoredBodyMetric,
} from "./types";

const hasOtherMeasurements = (
  doc: InstanceType<typeof TrainingBodyMetric>,
): boolean =>
  [doc.waist, doc.chest, doc.hips, doc.arm, doc.thigh].some(
    (v) => v !== null && v !== undefined,
  );

export class MongoBodyWeightRepository implements BodyWeightRepository {
  async list(
    userId: string,
    from: string | undefined,
    to: string,
    session: ClientSession,
  ): Promise<BodyWeightEntry[]> {
    const rows = await TrainingBodyMetric.find({
      userId,
      deletedAt: null,
      weight: { $ne: null },
      date: {
        ...(from ? { $gte: from } : {}),
        $lte: to,
      },
    })
      .sort({ date: 1, _id: 1 })
      .session(session);

    return rows.map((r) => ({ date: r.date, weight: r.weight as number }));
  }

  async findByDate(
    userId: string,
    date: string,
    session: ClientSession,
  ): Promise<StoredBodyMetric | null> {
    const doc = await TrainingBodyMetric.findOne({
      userId,
      date,
      deletedAt: null,
    }).session(session);
    if (!doc) return null;
    return {
      id: doc.id as string,
      date: doc.date,
      weight: doc.weight ?? null,
      hasOtherMeasurements: hasOtherMeasurements(doc),
      revision: doc.revision ?? 0,
    };
  }

  async upsertWeight(
    userId: string,
    date: string,
    weight: number,
    existing: StoredBodyMetric | null,
    session: ClientSession,
  ): Promise<BodyWeightEntry> {
    if (existing) {
      await TrainingBodyMetric.updateOne(
        { _id: existing.id, userId, deletedAt: null },
        { $set: { weight, revision: existing.revision + 1 } },
        { session },
      );
      return { date, weight };
    }
    await TrainingBodyMetric.create(
      [
        {
          userId,
          date,
          weight,
          revision: 0,
        },
      ],
      { session },
    );
    return { date, weight };
  }

  async clearWeight(
    userId: string,
    metricId: string,
    nextRevision: number,
    session: ClientSession,
  ): Promise<void> {
    await TrainingBodyMetric.updateOne(
      { _id: metricId, userId, deletedAt: null },
      { $set: { weight: null, revision: nextRevision } },
      { session },
    );
  }

  async softDelete(
    userId: string,
    metricId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void> {
    await TrainingBodyMetric.updateOne(
      { _id: metricId, userId, deletedAt: null },
      { $set: { deletedAt: now, revision: nextRevision } },
      { session },
    );
  }
}
