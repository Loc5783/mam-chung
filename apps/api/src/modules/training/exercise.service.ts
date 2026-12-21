import { objectId } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import {
  emptyQuerySchema,
  exerciseCreateSchema,
  exerciseLastQuerySchema,
} from "./schemas";
import { Exercise, ExerciseRepository, LastExercisePerformance } from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy bài tập.");

export class ExerciseService {
  constructor(
    private readonly repo: ExerciseRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
  ) {}

  async list(
    userId: string,
    rawQuery: unknown = {},
  ): Promise<{ items: Exercise[] }> {
    emptyQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      await this.users.read(userId, session);
      const items = await this.repo.listForUser(userId, session);
      return { items };
    });
  }

  async create(userId: string, raw: unknown): Promise<Exercise> {
    const input = exerciseCreateSchema.parse(raw);
    return this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      return this.repo.create(userId, input, session);
    });
  }

  async remove(userId: string, rawId: unknown): Promise<void> {
    const exerciseId = objectId.parse(rawId);
    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.repo.findActiveById(exerciseId, session);
      if (!existing) throw notFound();
      if (existing.userId === null) {
        throw new AppError(
          403,
          "SYSTEM_EXERCISE",
          "Không thể xóa bài tập mặc định.",
        );
      }
      if (existing.userId !== userId) throw notFound();
      await this.repo.softDelete(exerciseId, session);
    });
  }

  async last(
    userId: string,
    rawId: unknown,
    rawQuery: unknown = {},
  ): Promise<LastExercisePerformance> {
    const exerciseId = objectId.parse(rawId);
    const query = exerciseLastQuerySchema.parse(rawQuery);
    return this.transactions.run(async (session) => {
      await this.users.read(userId, session);
      const existing = await this.repo.findActiveById(exerciseId, session);
      if (
        !existing ||
        (existing.userId !== null && existing.userId !== userId)
      ) {
        throw notFound();
      }
      return this.repo.findLastCompletedSets(
        userId,
        exerciseId,
        query.excludeWorkoutId,
        session,
      );
    });
  }
}
