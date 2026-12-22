import { Clock } from "../../core/clock";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { calendarDate, shiftDay, todayInZone } from "../../utils/calendar";
import { emptyQuerySchema, historyQuerySchema } from "./schemas";
import {
  Page,
  PlanLogEntry,
  TrainingHistoryRepository,
  TrainingItem,
  TrainingSummary,
} from "./types";

export function mondayOfWeek(dayString: string): string {
  const [y, m, d] = dayString.split("-").map(Number);
  const dow = calendarDate(y, m, d).getUTCDay();
  const offsetFromMonday = (dow + 6) % 7;
  return shiftDay(dayString, -offsetFromMonday);
}

export class TrainingHistoryService {
  constructor(
    private readonly repo: TrainingHistoryRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async history(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<Page<TrainingItem>> {
    const query = historyQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      await this.users.read(userId, session);
      const { items, total } = await this.repo.historyPage(
        userId,
        query.page,
        query.limit,
        session,
      );
      return {
        items,
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async planLog(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<{ items: PlanLogEntry[] }> {
    emptyQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      await this.users.read(userId, session);
      return { items: await this.repo.planLog(userId, session) };
    });
  }

  async summary(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<TrainingSummary> {
    emptyQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const weekStart = mondayOfWeek(today);
      return this.repo.summary(userId, weekStart, today, session);
    });
  }
}
