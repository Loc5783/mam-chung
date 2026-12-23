import type { ClientSession } from "mongoose";
import { Clock } from "../../core/clock";
import { objectId } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { dayInZone, shiftDay, todayInZone } from "../../utils/calendar";
import { zonedDate } from "../../utils/dates";
import { nextDeadline } from "./recurrence";
import {
  emptyQuerySchema,
  todoOrderSchema,
  todoTimeSchema,
  todoCreateSchema,
  todoListQuerySchema,
  todoRevisionSchema,
  todoStatsQuerySchema,
  todoUpdateSchema,
} from "./schemas";
import {
  Page,
  Recurrence,
  StoredTodo,
  Todo,
  TodoCompleteResult,
  TodoPriority,
  TodoRepository,
  TodoStats,
  TodoSummary,
} from "./types";

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy việc cần làm.");

const staleRevision = () =>
  new AppError(
    409,
    "TODO_CHANGED",
    "Việc cần làm đã thay đổi. Vui lòng tải lại trước khi thao tác.",
  );

function isImportantPriority(priority: TodoPriority): boolean {
  return priority === "HIGH" || priority === "URGENT";
}

function resolveUpdatedPriority(
  current: TodoPriority,
  requestedImportant: boolean | undefined,
): TodoPriority {
  if (requestedImportant === undefined) return current;
  const currentlyImportant = isImportantPriority(current);
  if (requestedImportant === currentlyImportant) return current;
  return requestedImportant ? "HIGH" : "MEDIUM";
}

function assertValidRecurrence(
  recurrence: Recurrence,
  deadline: string | null,
) {
  if (recurrence !== "none" && !deadline) {
    throw new AppError(
      400,
      "DEADLINE_REQUIRED",
      "Việc lặp lại bắt buộc phải có hạn chót.",
    );
  }
}

function toTodoDto(stored: StoredTodo, today: string): Todo {
  const done = stored.status === "DONE";
  return {
    id: stored.id,
    title: stored.title,
    deadline: stored.deadline,
    important: isImportantPriority(stored.priority),
    recurrence: stored.recurrence,
    done,
    completedAt: stored.completedAt ? stored.completedAt.toISOString() : null,
    overdue: !done && stored.deadline !== null && stored.deadline < today,
    estimateMinutes: stored.estimateMinutes,
    timeSpentSeconds: stored.timeSpentSeconds,
    revision: stored.revision,
  };
}

export class TodoService {
  constructor(
    private readonly repo: TodoRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  private spawn(
    userId: string,
    name: string,
    existing: StoredTodo,
    today: string,
    session: ClientSession,
  ) {
    if (existing.recurrence === "none") return null;
    const anchorDay = existing.anchorDay ?? Number(existing.deadline!.slice(8));
    const nextDue = nextDeadline(
      existing.deadline!,
      existing.recurrence,
      anchorDay,
      today,
    );
    return this.repo.create(
      userId,
      {
        title: existing.title,
        estimateMinutes: existing.estimateMinutes,
        description: existing.description,
        deadline: nextDue,
        priority: existing.priority,
        recurrence: existing.recurrence,
        anchorDay,
        creatorName: existing.creatorName || name,
        sourceTaskId: existing.id,
        sortOrder: existing.sortOrder,
        listId: existing.listId,
      },
      session,
    );
  }
  private async catchUp(userId: string) {
    const missing = await this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      return (
        await this.repo.missed(
          userId,
          todayInZone(this.clock.now(), user.timezone),
          session,
        )
      ).length;
    });
    if (!missing) return;
    await this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      for (const task of await this.repo.missed(userId, today, session))
        await this.spawn(userId, user.name, task, today, session);
    });
  }
  async order(userId: string, raw: unknown) {
    const { ids } = todoOrderSchema.parse(raw);
    await this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      await this.repo.order(
        userId,
        todayInZone(this.clock.now(), user.timezone),
        ids,
        session,
      );
    });
  }
  async list(userId: string, rawQuery: unknown = {}): Promise<Page<Todo>> {
    const query = todoListQuerySchema.parse(rawQuery);
    await this.catchUp(userId);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const { items, total } = await this.repo.list(
        userId,
        query.view,
        today,
        query.page,
        query.limit,
        session,
      );
      return {
        items: items.map((item) => toTodoDto(item, today)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async create(userId: string, raw: unknown): Promise<Todo> {
    const input = todoCreateSchema.parse(raw);
    const deadline = input.deadline ?? null;
    const recurrence: Recurrence = input.recurrence ?? "none";
    assertValidRecurrence(recurrence, deadline);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const created = await this.repo.create(
        userId,
        {
          title: input.title,
          estimateMinutes: input.estimateMinutes ?? null,
          deadline,
          priority: input.important ? "HIGH" : "MEDIUM",
          recurrence,
          anchorDay: deadline ? Number(deadline.slice(8)) : null,
          creatorName: user.name,
        },
        session,
      );
      return toTodoDto(created, today);
    });
  }

  async update(userId: string, rawId: unknown, raw: unknown): Promise<Todo> {
    const todoId = objectId.parse(rawId);
    const input = todoUpdateSchema.parse(raw);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, todoId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      const title = input.title ?? existing.title;
      const deadline =
        input.deadline !== undefined ? input.deadline : existing.deadline;
      const recurrence = input.recurrence ?? existing.recurrence;
      assertValidRecurrence(recurrence, deadline);

      const priority = resolveUpdatedPriority(
        existing.priority,
        input.important,
      );
      const anchorDay =
        deadline !== existing.deadline
          ? deadline
            ? Number(deadline.slice(8))
            : null
          : (existing.anchorDay ??
            (deadline ? Number(deadline.slice(8)) : null));

      const today = todayInZone(this.clock.now(), user.timezone);
      const updated = await this.repo.update(
        userId,
        todoId,
        {
          title,
          estimateMinutes:
            input.estimateMinutes === undefined
              ? existing.estimateMinutes
              : input.estimateMinutes,
          deadline,
          priority,
          recurrence,
          anchorDay,
          nextRevision: existing.revision + 1,
        },
        session,
      );
      return toTodoDto(updated, today);
    });
  }

  async addTime(userId: string, rawId: unknown, raw: unknown): Promise<Todo> {
    const id = objectId.parse(rawId);
    const { seconds } = todoTimeSchema.parse(raw);
    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const updated = await this.repo.addTime(userId, id, seconds, session);
      if (!updated) throw notFound();
      return toTodoDto(updated, todayInZone(this.clock.now(), user.timezone));
    });
  }
  async complete(
    userId: string,
    rawId: unknown,
    raw: unknown,
  ): Promise<TodoCompleteResult> {
    const todoId = objectId.parse(rawId);
    const input = todoRevisionSchema.parse(raw);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, todoId, session);
      if (!existing) throw notFound();

      const now = this.clock.now();
      const today = todayInZone(now, user.timezone);

      if (existing.status === "DONE") {
        return { item: toTodoDto(existing, today), next: null };
      }
      if (existing.revision !== input.revision) throw staleRevision();

      if (existing.recurrence !== "none") {
        assertValidRecurrence(existing.recurrence, existing.deadline);
      }

      const completed = await this.repo.markCompleted(
        userId,
        todoId,
        now,
        existing.revision + 1,
        session,
      );

      let nextTodo: StoredTodo | null = null;
      if (
        existing.recurrence !== "none" &&
        !(await this.repo.hasSpawnedFrom(existing.id, session))
      ) {
        nextTodo = await this.spawn(
          userId,
          user.name,
          existing,
          today,
          session,
        );
      }

      return {
        item: toTodoDto(completed, today),
        next: nextTodo ? toTodoDto(nextTodo, today) : null,
      };
    });
  }

  async reopen(userId: string, rawId: unknown, raw: unknown): Promise<Todo> {
    const todoId = objectId.parse(rawId);
    const input = todoRevisionSchema.parse(raw);

    return this.transactions.run(async (session) => {
      const user = await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, todoId, session);
      if (!existing) throw notFound();

      const today = todayInZone(this.clock.now(), user.timezone);
      if (existing.status !== "DONE") {
        return toTodoDto(existing, today);
      }
      if (existing.revision !== input.revision) throw staleRevision();

      const reopened = await this.repo.markReopened(
        userId,
        todoId,
        existing.revision + 1,
        session,
      );
      return toTodoDto(reopened, today);
    });
  }

  async remove(userId: string, rawId: unknown, raw: unknown): Promise<void> {
    const todoId = objectId.parse(rawId);
    const input = todoRevisionSchema.parse(raw);

    await this.transactions.run(async (session) => {
      await this.users.lock(userId, session);
      const existing = await this.repo.findById(userId, todoId, session);
      if (!existing) throw notFound();
      if (existing.revision !== input.revision) throw staleRevision();

      await this.repo.softDelete(
        userId,
        todoId,
        this.clock.now(),
        existing.revision + 1,
        session,
      );
    });
  }

  async summary(userId: string, rawQuery: unknown = {}): Promise<TodoSummary> {
    emptyQuerySchema.parse(rawQuery);
    await this.catchUp(userId);
    return this.transactions.run(async (session) => {
      const user = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), user.timezone);
      const data = await this.repo.summary(userId, today, session);
      return {
        today: data.today,
        overdue: data.overdue,
        items: data.items.map((item) => toTodoDto(item, today)),
      };
    });
  }

  async stats(userId: string, rawQuery: unknown = {}): Promise<TodoStats> {
    const { days: length } = todoStatsQuerySchema.parse(rawQuery);
    await this.catchUp(userId);
    return this.transactions.run(async (session) => {
      const { timezone } = await this.users.read(userId, session);
      const today = todayInZone(this.clock.now(), timezone);
      const days = Array.from({ length }, (_, i) => ({
        date: shiftDay(today, i + 1 - length),
        done: 0,
        open: 0,
      }));
      const byDate = new Map(days.map((d) => [d.date, d]));
      const [y, m, d] = days[0].date.split("-").map(Number);
      const rows = await this.repo.stats(
        userId,
        zonedDate(y, m, d, timezone),
        session,
      );
      const result: TodoStats = {
        days,
        done: rows.done.length,
        onTime: 0,
        late: 0,
        open: { overdue: 0, today: 0, upcoming: 0, noDeadline: 0 },
      };
      for (const { completedAt, deadline } of rows.done) {
        const finished = dayInZone(completedAt, timezone);
        const slot = byDate.get(finished);
        if (slot) slot.done++;
        if (deadline) result[finished <= deadline ? "onTime" : "late"]++;
      }
      for (const deadline of rows.open) {
        const slot = deadline && byDate.get(deadline);
        if (slot) slot.open++;
        if (!deadline) result.open.noDeadline++;
        else if (deadline < today) result.open.overdue++;
        else if (deadline === today) result.open.today++;
        else result.open.upcoming++;
      }
      return result;
    });
  }
}
