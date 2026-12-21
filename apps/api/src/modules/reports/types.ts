export type CategoryTrend = {
  categoryId: string;
  name: string;
  amount: number;
  months: number[];
};
export type ReportOverview = {
  endMonth: string;
  months: { month: string; income: number; expense: number; net: number }[];
  /** Every day of the last month. */
  days: { date: string; income: number; expense: number }[];
  categories: CategoryTrend[];
  totalIncome: number;
  totalExpense: number;
  comparison: { incomeChange: number | null; expenseChange: number | null };
};
