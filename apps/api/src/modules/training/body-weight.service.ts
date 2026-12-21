import { Clock } from "../../core/clock";
import { day } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import { bodyWeightPutSchema, rangeQuerySchema, rangeStart } from "./schemas";
import { BodyWeightEntry, BodyWeightRepository } from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy bản ghi cân nặng.");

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
          "Không được ghi cân nặng cho ngày trong tương lai.",
        );
      }
      const existing = await this.repo.findByDate(userId, date, session);
      return this.repo.upsertWeight(
        userId,
        date,
        input.weight,
        existing,
        session,
      );
    });
  }

  async remove(userId: string, rawDate: unknown): Promise<void> {
    const date = day.parse(rawDate);
    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.repo.findByDate(userId, date, session);
      if (!existing || existing.weight === null) throw notFound();

      const nextRevision = existing.revision + 1;
      if (existing.hasOtherMeasurements) {
        await this.repo.clearWeight(userId, existing.id, nextRevision, session);
      } else {
        await this.repo.softDelete(
          userId,
          existing.id,
          nextRevision,
          this.clock.now(),
          session,
        );
      }
    });
  }
}
