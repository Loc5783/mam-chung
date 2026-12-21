import { ClientSession } from "mongoose";
import { TrainingRun, TrainingSession, TrainingSet } from "./models";
import { toRunDto } from "./run.repository";
import {
  SetType,
  StoredWorkoutSet,
  TrainingHistoryRepository,
  TrainingItem,
  TrainingSummary,
} from "./types";
import { formatStoredWorkout } from "./workout.service";

type SortKey = {
  id: string;
  date: string;
  createdAt: Date;
  kind: "strength" | "run";
};

const descendingSort = { date: -1, createdAt: -1, _id: -1 } as const;

function comesBefore(a: SortKey, b: SortKey): boolean {
  if (a.date !== b.date) return a.date > b.date;
  const ta = a.createdAt.getTime();
  const tb = b.createdAt.getTime();
  if (ta !== tb) return ta > tb;
  if (a.id !== b.id) return a.id > b.id;
  return a.kind === "strength";
}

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

async function hydrateWorkouts(
  userId: string,
  sessions: InstanceType<typeof TrainingSession>[],
  session: ClientSession,
) {
  if (sessions.length === 0) return new Map<string, TrainingItem>();

  const sets = await TrainingSet.find({
    userId,
    sessionId: { $in: sessions.map((w) => w._id) },
    deletedAt: null,
  })
    .sort({ createdAt: 1, _id: 1 })
    .session(session);

  const setsBySession = new Map<string, StoredWorkoutSet[]>();
  for (const s of sets) {
    const sid = s.sessionId.toString();
    let bucket = setsBySession.get(sid);
    if (!bucket) {
      bucket = [];
      setsBySession.set(sid, bucket);
    }
    bucket.push(toStoredSet(s));
  }

  return new Map<string, TrainingItem>(
    sessions.map((w) => {
      const id = w.id as string;
      return [
        id,
        formatStoredWorkout({
          id,
          date: w.date,
          durationMinutes: w.durationMinutes ?? null,
          notes: w.notes ?? "",
          revision: w.revision ?? 0,
          sets: setsBySession.get(id) ?? [],
        }),
      ];
    }),
  );
}

export class MongoTrainingHistoryRepository implements TrainingHistoryRepository {
  async historyPage(
    userId: string,
    page: number,
    limit: number,
    session: ClientSession,
  ): Promise<{ items: TrainingItem[]; total: number }> {
    const filter = { userId, deletedAt: null };
    const [workoutTotal, runTotal] = await Promise.all([
      TrainingSession.countDocuments(filter).session(session),
      TrainingRun.countDocuments(filter).session(session),
    ]);
    const total = workoutTotal + runTotal;
    const skip = (page - 1) * limit;

    if (total === 0 || skip >= total) {
      return { items: [], total };
    }

    let low = Math.max(0, skip - runTotal);
    let high = Math.min(skip, workoutTotal);

    while (low < high) {
      const i = Math.floor((low + high) / 2);
      const j = skip - i;
      const [wDoc, rDoc] = await Promise.all([
        TrainingSession.findOne(filter)
          .select({ date: 1, createdAt: 1 })
          .sort(descendingSort)
          .skip(i)
          .session(session),
        TrainingRun.findOne(filter)
          .select({ date: 1, createdAt: 1 })
          .sort(descendingSort)
          .skip(j - 1)
          .session(session),
      ]);

      const wKey: SortKey = {
        id: wDoc!.id as string,
        date: wDoc!.date,
        createdAt: wDoc!.createdAt,
        kind: "strength",
      };
      const rKey: SortKey = {
        id: rDoc!.id as string,
        date: rDoc!.date,
        createdAt: rDoc!.createdAt,
        kind: "run",
      };

      if (comesBefore(wKey, rKey)) {
        low = i + 1;
      } else {
        high = i;
      }
    }

    const workoutSkip = low;
    const runSkip = skip - workoutSkip;

    const [workoutDocs, runDocs] = await Promise.all([
      workoutSkip < workoutTotal
        ? TrainingSession.find(filter)
            .sort(descendingSort)
            .skip(workoutSkip)
            .limit(limit)
            .session(session)
        : Promise.resolve([]),
      runSkip < runTotal
        ? TrainingRun.find(filter)
            .sort(descendingSort)
            .skip(runSkip)
            .limit(limit)
            .session(session)
        : Promise.resolve([]),
    ]);

    type Tagged =
      | {
          key: SortKey;
          doc: InstanceType<typeof TrainingSession>;
          kind: "strength";
        }
      | { key: SortKey; doc: InstanceType<typeof TrainingRun>; kind: "run" };

    const merged: Tagged[] = [];
    let wi = 0;
    let ri = 0;
    while (
      merged.length < limit &&
      (wi < workoutDocs.length || ri < runDocs.length)
    ) {
      if (wi < workoutDocs.length && ri < runDocs.length) {
        const w = workoutDocs[wi];
        const r = runDocs[ri];
        const wKey: SortKey = {
          id: w.id as string,
          date: w.date,
          createdAt: w.createdAt,
          kind: "strength",
        };
        const rKey: SortKey = {
          id: r.id as string,
          date: r.date,
          createdAt: r.createdAt,
          kind: "run",
        };
        if (comesBefore(wKey, rKey)) {
          merged.push({ key: wKey, doc: w, kind: "strength" });
          wi++;
        } else {
          merged.push({ key: rKey, doc: r, kind: "run" });
          ri++;
        }
      } else if (wi < workoutDocs.length) {
        const w = workoutDocs[wi++];
        merged.push({
          key: {
            id: w.id as string,
            date: w.date,
            createdAt: w.createdAt,
            kind: "strength",
          },
          doc: w,
          kind: "strength",
        });
      } else {
        const r = runDocs[ri++];
        merged.push({
          key: {
            id: r.id as string,
            date: r.date,
            createdAt: r.createdAt,
            kind: "run",
          },
          doc: r,
          kind: "run",
        });
      }
    }

    const selectedWorkouts = merged
      .filter(
        (m): m is Extract<Tagged, { kind: "strength" }> =>
          m.kind === "strength",
      )
      .map((m) => m.doc);
    const hydratedWorkouts = await hydrateWorkouts(
      userId,
      selectedWorkouts,
      session,
    );

    const items: TrainingItem[] = merged.map((entry) =>
      entry.kind === "strength"
        ? hydratedWorkouts.get(entry.key.id)!
        : toRunDto(entry.doc),
    );

    return { items, total };
  }

  async summary(
    userId: string,
    weekStart: string,
    today: string,
    session: ClientSession,
  ): Promise<TrainingSummary> {
    const weekFilter = {
      userId,
      deletedAt: null,
      date: { $gte: weekStart, $lte: today },
    };
    const upToTodayFilter = {
      userId,
      deletedAt: null,
      date: { $lte: today },
    };

    const [workoutsWeek, runsWeek, latestWorkout, latestRun] =
      await Promise.all([
        TrainingSession.countDocuments(weekFilter).session(session),
        TrainingRun.countDocuments(weekFilter).session(session),
        TrainingSession.findOne(upToTodayFilter)
          .sort(descendingSort)
          .session(session),
        TrainingRun.findOne(upToTodayFilter)
          .sort(descendingSort)
          .session(session),
      ]);

    const sessionsThisWeek = workoutsWeek + runsWeek;

    if (!latestWorkout && !latestRun) {
      return { sessionsThisWeek, last: null };
    }

    if (latestWorkout && latestRun) {
      const wKey: SortKey = {
        id: latestWorkout.id as string,
        date: latestWorkout.date,
        createdAt: latestWorkout.createdAt,
        kind: "strength",
      };
      const rKey: SortKey = {
        id: latestRun.id as string,
        date: latestRun.date,
        createdAt: latestRun.createdAt,
        kind: "run",
      };
      if (comesBefore(wKey, rKey)) {
        const map = await hydrateWorkouts(userId, [latestWorkout], session);
        return {
          sessionsThisWeek,
          last: map.get(latestWorkout.id as string)!,
        };
      }
      return { sessionsThisWeek, last: toRunDto(latestRun) };
    }

    if (latestWorkout) {
      const map = await hydrateWorkouts(userId, [latestWorkout], session);
      return {
        sessionsThisWeek,
        last: map.get(latestWorkout.id as string)!,
      };
    }

    return { sessionsThisWeek, last: toRunDto(latestRun!) };
  }
}
