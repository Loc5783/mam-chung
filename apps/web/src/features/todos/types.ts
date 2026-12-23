export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type Todo = {
  id: string;
  title: string;
  estimateMinutes: number | null;
  timeSpentSeconds: number;
  deadline: string | null;
  important: boolean;
  recurrence: Recurrence;
  done: boolean;
  completedAt: string | null;
  overdue: boolean;
  revision: number;
};
export type TodoView = "today" | "expired" | "open" | "done";
export type TodoStatsData = {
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
export type TodoSummary = { today: number; overdue: number; items: Todo[] };
