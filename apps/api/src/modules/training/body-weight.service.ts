import { Clock } from "../../core/clock";
import { day } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import { bodyWeightPutSchema, rangeQuerySchema, rangeStart } from "./schemas";
import { BodyWeightEntry, BodyWeightRepository } from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy số đo của ngày này.");

export class BodyWeightService {
  constructor(
    private readonly repo: BodyWeightRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async list(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<{ items: BodyWeightEntry[] }> {
    const query = rangeQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const from = rangeStart(today, query.range);
      const items = await this.repo.list(userId, from, today, session);
      return { items };
    });
  }

  async put(
    userId: string,
    rawDate: unknown,
    rawBody: unknown,
  ): Promise<BodyWeightEntry> {
    const date = day.parse(rawDate);
    const input = bodyWeightPutSchema.parse(rawBody);
    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      if (date > today) {
        throw new AppError(
          400,
          "FUTURE_DATE",
          "Không được ghi số đo cho ngày trong tương lai.",
        );
      }
      const existing = await this.repo.findByDate(userId, date, session);
      return this.repo.upsert(userId, date, input, existing, session);
    });
  }

  async remove(userId: string, rawDate: unknown): Promise<void> {
    const date = day.parse(rawDate);
    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.repo.findByDate(userId, date, session);
      if (!existing) throw notFound();
      await this.repo.softDelete(
        userId,
        existing.id,
        existing.revision + 1,
        this.clock.now(),
        session,
      );
    });
  }
}
