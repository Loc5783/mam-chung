export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type Todo = {
  id: string;
  title: string;
  deadline: string | null;
  important: boolean;
  recurrence: Recurrence;
  done: boolean;
  completedAt: string | null;
  overdue: boolean;
  revision: number;
};
export type TodoView = "today" | "open" | "done";
export type TodoSummary = { today: number; overdue: number; items: Todo[] };
