import { Clock } from "../../core/clock";
import { UserAccess } from "../../core/users";
import { TransactionRunner } from "../../core/transactions";
import type { LedgerReader } from "../ledger/types";
import {
  dayInZone,
  monthRange,
  shiftDay,
  shiftMonth,
  todayInZone,
} from "../../utils/calendar";
import { addMoney, sumMoney } from "../../utils/money";
import { query } from "./schemas";
import { CategoryTrend, ReportOverview } from "./types";
function change(current: number, previous: number) {
  return previous
    ? Math.round((addMoney(current, -previous) / previous) * 1000) / 10
    : null;
}
export class ReportService {
  constructor(
    private readonly reader: LedgerReader,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}
  overview(user: string, raw: unknown): Promise<ReportOverview> {
    const input = query.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.read(user, s);
      const endMonth =
        input.endMonth ?? todayInZone(this.clock.now(), timezone).slice(0, 7);
      const months = Array.from({ length: input.months }, (_, i) => ({
        month: shiftMonth(endMonth, i + 1 - input.months),
        income: 0,
        expense: 0,
        net: 0,
      }));
      const days: ReportOverview["days"] = [];
      for (
        let date = `${endMonth}-01`;
        date.startsWith(endMonth);
        date = shiftDay(date, 1)
      )
        days.push({ date, income: 0, expense: 0 });
      const { start } = monthRange(months[0].month, timezone),
        { end } = monthRange(endMonth, timezone);
      const rows = await this.reader.rows(user, start, end, s);
      const names = await this.reader.categoryNames(user, s);
      const groups = new Map<string, CategoryTrend>();
      for (const { type, date, amount, categoryId } of rows) {
        const local = dayInZone(date, timezone);
        const label = local.slice(0, 7);
        const i = months.findIndex((m) => m.month === label);
        const m = months[i];
        m[type] = addMoney(m[type], amount);
        if (label === endMonth) {
          const d = days[Number(local.slice(8)) - 1];
          d[type] = addMoney(d[type], amount);
        }
        if (type === "income") continue;
        const group = groups.get(categoryId) ?? {
          categoryId,
          name: names.get(categoryId) ?? "Khác",
          amount: 0,
          months: months.map(() => 0),
        };
        group.amount = addMoney(group.amount, amount);
        group.months[i] = addMoney(group.months[i], amount);
        groups.set(categoryId, group);
      }
      for (const m of months) m.net = addMoney(m.income, -m.expense);
      const current = months.at(-1)!,
        previous = months.at(-2)!;
      return {
        endMonth,
        months,
        days,
        categories: [...groups.values()].sort(
          (a, b) =>
            b.amount - a.amount || a.categoryId.localeCompare(b.categoryId),
        ),
        totalIncome: sumMoney(months.map((m) => m.income)),
        totalExpense: sumMoney(months.map((m) => m.expense)),
        comparison: {
          incomeChange: change(current.income, previous.income),
          expenseChange: change(current.expense, previous.expense),
        },
      };
    });
  }
}
