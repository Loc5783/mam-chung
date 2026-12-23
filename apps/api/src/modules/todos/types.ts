import type { ClientSession } from "mongoose";

export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type ActiveRecurrence = Exclude<Recurrence, "none">;
export type TodoView = "today" | "expired" | "open" | "done";
export type TodoPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TodoStatus = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";

export type Todo = {
  id: string;
  title: string;
  deadline: string | null;
  important: boolean;
  recurrence: Recurrence;
  done: boolean;
  completedAt: string | null;
  overdue: boolean;
  estimateMinutes: number | null;
  timeSpentSeconds: number;
  revision: number;
};

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

export type TodoCompleteResult = {
  item: Todo;
  next: Todo | null;
};

export type TodoSummary = {
  today: number;
  overdue: number;
  items: Todo[];
};

export type TodoStats = {
  /** Finished that day, and still open with that day as its deadline. */
  days: { date: string; done: number; open: number }[];
  done: number;
  onTime: number;
  late: number;
  open: {
    overdue: number;
    today: number;
    upcoming: number;
    noDeadline: number;
  };
};

export type StoredTodo = {
  id: string;
  title: string;
  description: string;
  sortOrder: number | null;
  deadline: string | null;
  priority: TodoPriority;
  status: TodoStatus;
  recurrence: Recurrence;
  anchorDay: number | null;
  completedAt: Date | null;
  creatorName: string;
  listId: string | null;
  estimateMinutes: number | null;
  timeSpentSeconds: number;
  revision: number;
};

export interface TodoRepository {
  order(
    userId: string,
    today: string,
    ids: string[],
    session: ClientSession,
  ): Promise<void>;
  missed(
    userId: string,
    today: string,
    session: ClientSession,
  ): Promise<StoredTodo[]>;
  list(
    userId: string,
    view: TodoView,
    today: string,
    page: number,
    limit: number,
    session: ClientSession,
  ): Promise<{ items: StoredTodo[]; total: number }>;
  findById(
    userId: string,
    todoId: string,
    session: ClientSession,
  ): Promise<StoredTodo | null>;
  create(
    userId: string,
    input: {
      title: string;
      description?: string;
      deadline: string | null;
      estimateMinutes: number | null;
      priority: TodoPriority;
      recurrence: Recurrence;
      anchorDay: number | null;
      creatorName: string;
      sortOrder?: number | null;
      sourceTaskId?: string | null;
      listId?: string | null;
    },
    session: ClientSession,
  ): Promise<StoredTodo>;
  update(
    userId: string,
    todoId: string,
    input: {
      title: string;
      deadline: string | null;
      estimateMinutes: number | null;
      priority: TodoPriority;
      recurrence: Recurrence;
      anchorDay: number | null;
      nextRevision: number;
    },
    session: ClientSession,
  ): Promise<StoredTodo>;
  addTime(
    userId: string,
    todoId: string,
    seconds: number,
    session: ClientSession,
  ): Promise<StoredTodo | null>;
  markCompleted(
    userId: string,
    todoId: string,
    completedAt: Date,
    nextRevision: number,
    session: ClientSession,
  ): Promise<StoredTodo>;
  markReopened(
    userId: string,
    todoId: string,
    nextRevision: number,
    session: ClientSession,
  ): Promise<StoredTodo>;
  hasSpawnedFrom(
    sourceTaskId: string,
    session: ClientSession,
  ): Promise<boolean>;
  softDelete(
    userId: string,
    todoId: string,
    deletedAt: Date,
    nextRevision: number,
    session: ClientSession,
  ): Promise<void>;
  summary(
    userId: string,
    today: string,
    session: ClientSession,
  ): Promise<{ today: number; overdue: number; items: StoredTodo[] }>;
  /** Tasks finished since a moment, and the deadlines of all open ones. */
  stats(
    userId: string,
    since: Date,
    session: ClientSession,
  ): Promise<{
    done: { completedAt: Date; deadline: string | null }[];
    open: (string | null)[];
  }>;
}
