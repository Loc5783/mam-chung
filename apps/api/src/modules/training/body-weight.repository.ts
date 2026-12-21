import { ClientSession } from "mongoose";
import { TrainingBodyMetric } from "./models";
import { bodyMeasures } from "./schemas";
import {
  BodyWeightEntry,
  BodyWeightInput,
  BodyWeightRepository,
  StoredBodyMetric,
} from "./types";

/** Leaves out whatever was not measured that day. */
const toEntry = (
  doc: InstanceType<typeof TrainingBodyMetric>,
): BodyWeightEntry => {
  const entry: BodyWeightEntry = { date: doc.date };
  for (const key of bodyMeasures) {
    const value = doc[key];
    if (typeof value === "number") entry[key] = value;
  }
  return entry;
};

const measured = {
  $or: bodyMeasures.map((key) => ({ [key]: { $ne: null } })),
};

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
      ...measured,
      date: {
        ...(from ? { $gte: from } : {}),
        $lte: to,
      },
    })
      .sort({ date: 1, _id: 1 })
      .session(session);

    return rows.map(toEntry);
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
    return { id: doc.id as string, revision: doc.revision ?? 0 };
  }

  async upsert(
    userId: string,
    date: string,
    input: BodyWeightInput,
    existing: StoredBodyMetric | null,
    session: ClientSession,
  ): Promise<BodyWeightEntry> {
    if (existing) {
      const doc = await TrainingBodyMetric.findOneAndUpdate(
        { _id: existing.id, userId, deletedAt: null },
        { $set: { ...input, revision: existing.revision + 1 } },
        { session, new: true },
      );
      return toEntry(doc!);
    }
    const [doc] = await TrainingBodyMetric.create(
      [{ userId, date, ...input, revision: 0 }],
      { session },
    );
    return toEntry(doc);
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
