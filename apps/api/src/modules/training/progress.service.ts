import { Clock } from "../../core/clock";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { shiftDay, todayInZone } from "../../utils/calendar";
import { mondayOfWeek } from "./history.service";
import {
  rangeQuerySchema,
  rangeStart,
  strengthProgressQuerySchema,
} from "./schemas";
import {
  ProgressRepository,
  Run,
  RunningProgress,
  StrengthLift,
  StrengthPoint,
  StrengthProgress,
  TrainingWeek,
  WeeklyTraining,
} from "./types";

/** Estimated one-rep max by Epley, rounded to 0.1 kg; one rep is the weight itself. */
export function epley(weight: number, reps: number): number {
  const estimate = reps === 1 ? weight : (weight * (30 + reps)) / 30;
  return Math.round(estimate * 10) / 10;
}

/** Kilograms times reps can carry float noise; weights have at most 2 decimals. */
const roundVolume = (volume: number) => Math.round(volume * 100) / 100;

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
      let bestE1rm: StrengthLift | null = null;
      const dailyBest = new Map<string, StrengthPoint>();
      const dailyE1rm = new Map<string, number>();

      for (const row of allSets) {
        if (!record || isBetterLift(row, record)) {
          record = row;
        }
        const e1rm = epley(row.weight, row.reps);
        if (
          e1rm > 0 &&
          (!bestE1rm ||
            e1rm > bestE1rm.e1rm ||
            (e1rm === bestE1rm.e1rm && isBetterLift(row, bestE1rm)))
        ) {
          bestE1rm = { ...row, e1rm };
        }
        if (!from || row.date >= from) {
          const prevDayBest = dailyBest.get(row.date);
          if (!prevDayBest || isBetterLift(row, prevDayBest)) {
            dailyBest.set(row.date, row);
          }
          dailyE1rm.set(row.date, Math.max(dailyE1rm.get(row.date) ?? 0, e1rm));
        }
      }

      const points = [...dailyBest.values()]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((point) => ({ ...point, e1rm: dailyE1rm.get(point.date)! }));

      return {
        exerciseId: exercise.id,
        name: exercise.name,
        points,
        record,
        bestE1rm,
      };
    });
  }

  /** Sets and kilograms times reps per week and muscle group, oldest week first. */
  async weekly(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<WeeklyTraining> {
    const query = rangeQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const from = rangeStart(today, query.range);
      // The first week is counted whole, so no bar shows part of a week.
      const start = from ? mondayOfWeek(from) : undefined;
      const sets = await this.repo.listSetsInRange(
        userId,
        start,
        today,
        session,
      );

      const thisWeek = mondayOfWeek(today);
      const earliest = sets.reduce<string>(
        (min, s) => (s.date < min ? s.date : min),
        today,
      );
      const weeks = new Map<string, TrainingWeek & { workouts: Set<string> }>();
      for (
        let week = start ?? mondayOfWeek(earliest);
        week <= thisWeek;
        week = shiftDay(week, 7)
      ) {
        weeks.set(week, {
          week,
          sessions: 0,
          sets: 0,
          volume: 0,
          groups: [],
          workouts: new Set(),
        });
      }

      for (const set of sets) {
        const week = weeks.get(mondayOfWeek(set.date))!;
        const volume = set.weight * set.reps;
        week.workouts.add(set.sessionId);
        week.sets += 1;
        week.volume += volume;
        let group = week.groups.find((g) => g.group === set.muscleGroup);
        if (!group) {
          group = { group: set.muscleGroup, sets: 0, volume: 0 };
          week.groups.push(group);
        }
        group.sets += 1;
        group.volume += volume;
      }

      return {
        weeks: [...weeks.values()].map(({ workouts, ...week }) => ({
          ...week,
          sessions: workouts.size,
          volume: roundVolume(week.volume),
          groups: week.groups
            .map((g) => ({ ...g, volume: roundVolume(g.volume) }))
            .sort(
              (a, b) => b.sets - a.sets || a.group.localeCompare(b.group, "vi"),
            ),
        })),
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
