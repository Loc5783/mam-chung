import { Clock } from "../../core/clock";
import { objectId } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import { nextDeadline } from "./recurrence";
import {
  emptyQuerySchema,
  todoCreateSchema,
  todoListQuerySchema,
  todoRevisionSchema,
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

  async list(userId: string, rawQuery: unknown = {}): Promise<Page<Todo>> {
    const query = todoListQuerySchema.parse(rawQuery);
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
        const anchorDay =
          existing.anchorDay ?? Number(existing.deadline!.slice(8));
        const nextDue = nextDeadline(
          existing.deadline!,
          existing.recurrence,
          anchorDay,
          today,
        );
        nextTodo = await this.repo.create(
          userId,
          {
            title: existing.title,
            description: existing.description,
            deadline: nextDue,
            priority: existing.priority,
            recurrence: existing.recurrence,
            anchorDay,
            creatorName: existing.creatorName || user.name,
            sourceTaskId: existing.id,
            listId: existing.listId,
          },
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
}
