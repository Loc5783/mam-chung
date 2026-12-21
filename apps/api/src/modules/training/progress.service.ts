import { Clock } from "../../core/clock";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import {
  rangeQuerySchema,
  rangeStart,
  strengthProgressQuerySchema,
} from "./schemas";
import {
  ProgressRepository,
  Run,
  RunningProgress,
  StrengthPoint,
  StrengthProgress,
} from "./types";

function isBetterLift(
  candidate: StrengthPoint,
  current: StrengthPoint,
): boolean {
  if (candidate.weight !== current.weight) {
    return candidate.weight > current.weight;
  }
  if (candidate.reps !== current.reps) {
    return candidate.reps > current.reps;
  }
  return candidate.date < current.date;
}

export class ProgressService {
  constructor(
    private readonly repo: ProgressRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async strength(userId: string, rawQuery: unknown): Promise<StrengthProgress> {
    const query = strengthProgressQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const exercise = await this.repo.findAccessibleExercise(
        userId,
        query.exerciseId,
        session,
      );
      if (!exercise) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy bài tập.");
      }

      const today = todayInZone(this.clock.now(), user.timezone);
      const from = rangeStart(today, query.range);
      const allSets = await this.repo.listQualifyingStrengthSets(
        userId,
        query.exerciseId,
        today,
        session,
      );

      let record: StrengthPoint | null = null;
      const dailyBest = new Map<string, StrengthPoint>();

      for (const row of allSets) {
        if (!record || isBetterLift(row, record)) {
          record = row;
        }
        if (!from || row.date >= from) {
          const prevDayBest = dailyBest.get(row.date);
          if (!prevDayBest || isBetterLift(row, prevDayBest)) {
            dailyBest.set(row.date, row);
          }
        }
      }

      const points = [...dailyBest.values()].sort((a, b) =>
        a.date.localeCompare(b.date),
      );

      return {
        exerciseId: exercise.id,
        name: exercise.name,
        points,
        record,
      };
    });
  }

  async running(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<RunningProgress> {
    const query = rangeQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const from = rangeStart(today, query.range);
      const runs = await this.repo.listRunsInRange(
        userId,
        from,
        today,
        session,
      );

      let longest: Run | null = null;
      let sumDistance = 0;
      for (const run of runs) {
        sumDistance += run.distanceKm;
        if (
          !longest ||
          run.distanceKm > longest.distanceKm ||
          (run.distanceKm === longest.distanceKm &&
            run.durationSeconds < longest.durationSeconds)
        ) {
          longest = run;
        }
      }

      return {
        points: runs.map((r) => ({
          date: r.date,
          distanceKm: r.distanceKm,
          paceSecondsPerKm: r.paceSecondsPerKm,
        })),
        longest,
        totalRuns: runs.length,
        totalDistanceKm: Math.round(sumDistance * 100) / 100,
      };
    });
  }
}
