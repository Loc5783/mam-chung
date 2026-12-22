import { ClientSession } from "mongoose";
import { TrainingRun } from "./models";
import { Run, RunRepository } from "./types";

export const toRunDto = (doc: InstanceType<typeof TrainingRun>): Run => ({
  id: doc.id as string,
  kind: "run",
  date: doc.date,
  distanceKm: doc.distanceKm,
  durationSeconds: doc.durationSeconds,
  paceSecondsPerKm: doc.paceSecondsPerKm,
  notes: doc.notes ?? "",
  revision: doc.revision ?? 0,
  editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
});

export class MongoRunRepository implements RunRepository {
  async create(
    userId: string,
    input: {
      date: string;
      distanceKm: number;
      durationSeconds: number;
      paceSecondsPerKm: number;
      notes: string;
    },
    session: ClientSession,
  ): Promise<Run> {
    const [doc] = await TrainingRun.create(
      [
        {
          userId,
          date: input.date,
          distanceKm: input.distanceKm,
          durationSeconds: input.durationSeconds,
          paceSecondsPerKm: input.paceSecondsPerKm,
          notes: input.notes,
          revision: 0,
        },
      ],
      { session },
    );
    return toRunDto(doc);
  }

  async findById(
    userId: string,
    runId: string,
    session: ClientSession,
  ): Promise<Run | null> {
    const doc = await TrainingRun.findOne({
      _id: runId,
      userId,
      deletedAt: null,
    }).session(session);
    return doc ? toRunDto(doc) : null;
  }

  async update(
    userId: string,
    runId: string,
    input: {
      date: string;
      distanceKm: number;
      durationSeconds: number;
      paceSecondsPerKm: number;
      notes: string;
      nextRevision: number;
      editedAt: Date | null;
    },
    session: ClientSession,
  ): Promise<Run> {
    const doc = await TrainingRun.findOneAndUpdate(
      { _id: runId, userId, deletedAt: null },
      {
        $set: {
          date: input.date,
          distanceKm: input.distanceKm,
          durationSeconds: input.durationSeconds,
          paceSecondsPerKm: input.paceSecondsPerKm,
          notes: input.notes,
          revision: input.nextRevision,
          editedAt: input.editedAt,
        },
      },
      { new: true, session },
    );
    return toRunDto(doc!);
  }

  async softDelete(
    userId: string,
    runId: string,
    nextRevision: number,
    now: Date,
    session: ClientSession,
  ): Promise<void> {
    await TrainingRun.updateOne(
      { _id: runId, userId, deletedAt: null },
      { $set: { deletedAt: now, revision: nextRevision } },
      { session },
    );
  }
}
