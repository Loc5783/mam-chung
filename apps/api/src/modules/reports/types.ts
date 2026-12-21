export type CategoryTrend = {
  categoryId: string;
  name: string;
  amount: number;
  months: number[];
};
export type ReportOverview = {
  endMonth: string;
  months: { month: string; income: number; expense: number; net: number }[];
  categories: CategoryTrend[];
  totalIncome: number;
  totalExpense: number;
  comparison: { incomeChange: number | null; expenseChange: number | null };
};
