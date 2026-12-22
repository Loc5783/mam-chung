import type { AxiosResponse } from "axios";
import type { Category, Entry, LedgerSummary } from "../features/ledger/types";
import type { ReportOverview } from "../features/reports/ReportsTab";
import type { SavingsGoal } from "../features/savings/types";
import type { Todo } from "../features/todos/types";
import type { Exercise, Run, Workout } from "../features/training/types";
/** Sample replies in the shapes fixed by the API contract. */
export const food: Category = {
  id: "food",
  name: "Ăn uống",
  type: "expense",
  icon: "Utensils",
  isSystem: true,
};
export const coffee: Category = {
  id: "coffee",
  name: "Cà phê",
  type: "expense",
  icon: "Coffee",
  isSystem: false,
};
const salary: Category = {
  id: "salary",
  name: "Lương",
  type: "income",
  icon: "Briefcase",
  isSystem: true,
};
export const entry: Entry = {
  id: "e1",
  type: "expense",
  amount: 45000,
  date: "2026-12-01",
  categoryId: "food",
  categoryName: "Ăn uống",
  categoryIcon: "Utensils",
  note: "Bún bò",
};
const summary: LedgerSummary = {
  month: "2026-12",
  income: 20000000,
  expense: 1250000,
  net: 18750000,
  byCategory: [
    {
      categoryId: "food",
      name: "Ăn uống",
      icon: "Utensils",
      type: "expense",
      amount: 1250000,
    },
  ],
};
export const goal: SavingsGoal = {
  id: "g1",
  name: "Du lịch",
  targetAmount: 10000000,
  savedAmount: 12000000,
  progress: 120,
  deadline: "2027-06-01",
  notes: "",
};
const report: ReportOverview = {
  endMonth: "2026-12",
  months: [
    { month: "2026-11", income: 0, expense: 1000000, net: -1000000 },
    { month: "2026-12", income: 20000000, expense: 1250000, net: 18750000 },
  ],
  days: [
    { date: "2026-12-01", income: 20000000, expense: 250000 },
    { date: "2026-12-02", income: 0, expense: 1000000 },
  ],
  categories: [
    {
      categoryId: "food",
      name: "Ăn uống",
      amount: 2250000,
      months: [1000000, 1250000],
    },
  ],
  totalIncome: 20000000,
  totalExpense: 2250000,
  comparison: { incomeChange: null, expenseChange: 25 },
};
export const bench: Exercise = {
  id: "bench",
  name: "Đẩy ngực",
  muscleGroup: "Ngực",
  isSystem: true,
};
const squat: Exercise = {
  id: "squat",
  name: "Squat",
  muscleGroup: "Chân",
  isSystem: true,
};
export const workout: Workout = {
  id: "w1",
  kind: "strength",
  date: "2026-12-01",
  durationMinutes: 45,
  notes: "",
  revision: 3,
  exercises: [
    {
      exerciseId: "bench",
      name: "Đẩy ngực",
      sets: [{ weight: 42.5, reps: 8 }],
    },
  ],
  plan: { week: 1, day: 1 },
  editedAt: "2026-12-01T07:05:00.000Z",
};
export const run: Run = {
  id: "r1",
  kind: "run",
  date: "2026-11-30",
  distanceKm: 5,
  durationSeconds: 1500,
  paceSecondsPerKm: 300,
  notes: "",
  revision: 1,
  editedAt: null,
};
export const todo: Todo = {
  id: "t1",
  title: "Nộp tiền nhà",
  deadline: "2026-12-01",
  important: false,
  recurrence: "monthly",
  done: false,
  completedAt: null,
  overdue: true,
  revision: 2,
};
const page = <T>(items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  limit: 20,
});
const replies: Record<string, unknown> = {
  "/ledger/categories": { items: [food, coffee, salary] },
  "/ledger/entries": page([entry]),
  "/ledger/summary": summary,
  "/savings-goals": { items: [goal] },
  "/savings-goals/g1/contributions": page([
    { id: "c1", amount: 500000, date: "2026-12-01", notes: "" },
  ]),
  "/reports/overview": report,
  "/todos/stats": {
    days: [
      { date: "2026-12-01", done: 0, open: 1 },
      { date: "2026-12-02", done: 3, open: 0 },
    ],
    done: 3,
    onTime: 2,
    late: 1,
    open: { overdue: 1, today: 0, upcoming: 0, noDeadline: 0 },
  },
  "/training/exercises": { items: [bench, squat] },
  "/training/exercises/bench/last": {
    date: "2026-12-01",
    sets: [
      { weight: 42.5, reps: 8 },
      { weight: 45, reps: 6 },
    ],
  },
  "/training/exercises/squat/last": { date: null, sets: [] },
  "/training/history": page([workout, run]),
  "/training/plan-log": {
    items: [{ workoutId: "w1", date: "2026-12-01", week: 1, day: 1 }],
  },
  "/training/progress/strength": {
    exerciseId: "bench",
    name: "Đẩy ngực",
    points: [{ date: "2026-12-01", weight: 42.5, reps: 8, e1rm: 53.8 }],
    record: { date: "2026-10-01", weight: 50, reps: 3 },
    bestE1rm: { date: "2026-10-01", weight: 50, reps: 3, e1rm: 55 },
  },
  "/training/progress/weekly": {
    weeks: [
      {
        week: "2026-11-23",
        sessions: 2,
        sets: 9,
        volume: 4000,
        groups: [
          { group: "Ngực", sets: 6, volume: 2500 },
          { group: "Chân", sets: 3, volume: 1500 },
        ],
      },
      {
        week: "2026-11-30",
        sessions: 3,
        sets: 34,
        volume: 9000,
        groups: [
          { group: "Chân", sets: 22, volume: 3000 },
          { group: "Ngực", sets: 12, volume: 6000 },
        ],
      },
    ],
  },
  "/training/progress/running": {
    points: [{ date: "2026-11-30", distanceKm: 5, paceSecondsPerKm: 300 }],
    longest: run,
    totalRuns: 1,
    totalDistanceKm: 5,
  },
  "/training/body-weight": {
    items: [
      { date: "2026-11-01", weight: 62, waist: 80 },
      { date: "2026-12-01", weight: 62.5, waist: 78.5 },
    ],
  },
  "/training/summary": { sessionsThisWeek: 3, last: workout },
  "/todos": page([todo]),
  "/todos/summary": { today: 0, overdue: 1, items: [todo] },
};
export async function fakeGet<R = AxiosResponse>(url: string): Promise<R> {
  if (!(url in replies)) throw new Error(`Không có dữ liệu mẫu cho ${url}`);
  return { data: replies[url] } as R;
}
