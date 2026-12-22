import { Clock } from "../../core/clock";
import { objectId } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import {
  revisionBodySchema,
  runCreateSchema,
  runUpdateSchema,
} from "./schemas";
import { Run, RunRepository } from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy buổi chạy.");

const staleRevision = () =>
  new AppError(
    409,
    "TRAINING_CHANGED",
    "Dữ liệu tập luyện đã thay đổi. Vui lòng tải lại trước khi thao tác.",
  );

function assertNotFutureDate(date: string, today: string) {
  if (date > today) {
    throw new AppError(
      400,
      "FUTURE_DATE",
      "Không được ghi dữ liệu tập luyện cho ngày trong tương lai.",
    );
  }
}

const computePace = (durationSeconds: number, distanceKm: number) =>
  Math.round(durationSeconds / distanceKm);

export class RunService {
  constructor(
    private readonly repo: RunRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async create(userId: string, raw: unknown): Promise<Run> {
    const input = runCreateSchema.parse(raw);
    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      assertNotFutureDate(
        input.date,
        todayInZone(this.clock.now(), user.timezone),
      );
      return this.repo.create(
        userId,
        {
          date: input.date,
          distanceKm: input.distanceKm,
          durationSeconds: input.durationSeconds,
          paceSecondsPerKm: computePace(
            input.durationSeconds,
            input.distanceKm,
          ),
          notes: input.notes,
        },
        session,
      );
    });
  }

  async update(userId: string, rawId: unknown, raw: unknown): Promise<Run> {
    const runId = objectId.parse(rawId);
    const input = runUpdateSchema.parse(raw);
    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, runId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      assertNotFutureDate(
        input.date,
        todayInZone(this.clock.now(), user.timezone),
      );

      const changed =
        existing.date !== input.date ||
        existing.distanceKm !== input.distanceKm ||
        existing.durationSeconds !== input.durationSeconds ||
        existing.notes !== input.notes;

      return this.repo.update(
        userId,
        runId,
        {
          date: input.date,
          distanceKm: input.distanceKm,
          durationSeconds: input.durationSeconds,
          paceSecondsPerKm: computePace(
            input.durationSeconds,
            input.distanceKm,
          ),
          notes: input.notes,
          nextRevision: existing.revision + 1,
          editedAt: changed
            ? this.clock.now()
            : existing.editedAt
              ? new Date(existing.editedAt)
              : null,
        },
        session,
      );
    });
  }

  async remove(userId: string, rawId: unknown, raw: unknown): Promise<void> {
    const runId = objectId.parse(rawId);
    const input = revisionBodySchema.parse(raw);
    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, runId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      await this.repo.softDelete(
        userId,
        runId,
        existing.revision + 1,
        this.clock.now(),
        session,
      );
    });
  }
}
