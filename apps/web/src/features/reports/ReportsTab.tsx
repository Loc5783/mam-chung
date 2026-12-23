import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { chartColors, DataTable, TrendChart } from "../../components/charts";
import {
  Card,
  CountUp,
  EmptyState,
  Loaded,
  Segmented,
} from "../../components/ui";
import { MonthPicker } from "../../components/ui/MonthPicker";
import { formatMonth, useToday } from "../../lib/day";
import { formatMoney, formatNumber, formatShortMoney } from "../../lib/format";
import { getData, useKey } from "../../lib/query";
import { MonthDetail } from "./MonthDetail";
export type ReportOverview = {
  endMonth: string;
  months: { month: string; income: number; expense: number; net: number }[];
  /** Every day of the last month. */
  days: { date: string; income: number; expense: number }[];
  categories: {
    categoryId: string;
    name: string;
    amount: number;
    months: number[];
  }[];
  totalIncome: number;
  totalExpense: number;
  comparison: { incomeChange: number | null; expenseChange: number | null };
};
const change = (value: number | null) =>
  value === null
    ? "Tháng trước chưa có số liệu"
    : `${value > 0 ? "+" : ""}${formatNumber(value)}% so với tháng trước`;
function Report({ data }: { data: ReportOverview }) {
  const last = data.months.at(-1);
  if (!last || (!data.totalIncome && !data.totalExpense))
    return <EmptyState>Chưa có khoản thu chi nào trong khoảng này.</EmptyState>;
  return (
    <>
      <Card>
        <dl className="stats">
          <div className="stat">
            <dt>Chi tháng {formatMonth(last.month)}</dt>
            <dd>
              <CountUp value={last.expense} format={formatMoney} />
              <small>{change(data.comparison.expenseChange)}</small>
            </dd>
          </div>
          <div className="stat">
            <dt>Thu tháng {formatMonth(last.month)}</dt>
            <dd>
              <CountUp value={last.income} format={formatMoney} />
              <small>{change(data.comparison.incomeChange)}</small>
            </dd>
          </div>
          <div className="stat">
            <dt>Đã chi trong {data.months.length} tháng</dt>
            <dd>
              <CountUp value={data.totalExpense} format={formatMoney} />
              <small>Đã thu {formatMoney(data.totalIncome)}</small>
            </dd>
          </div>
        </dl>
      </Card>
      <MonthDetail data={data} />
      <Card>
        <h2>Thu và chi từng tháng</h2>
        <TrendChart
          kind="bar"
          label={`Thu và chi ${data.months.length} tháng, số liệu ở bảng bên dưới`}
          data={data.months}
          x="month"
          series={[
            { key: "income", name: "Thu", color: chartColors.income },
            { key: "expense", name: "Chi", color: chartColors.expense },
          ]}
          formatX={(m) => `T${Number(m.slice(5))}`}
          formatTipX={(m) => `Tháng ${formatMonth(m)}`}
          formatY={formatShortMoney}
          formatTipY={formatMoney}
        />
        <DataTable
          head={["Tháng", "Thu", "Chi", "Số dư còn lại"]}
          rows={data.months.map((m) => [
            formatMonth(m.month),
            formatMoney(m.income),
            formatMoney(m.expense),
            formatMoney(m.net),
          ])}
        />
      </Card>
      {data.categories.length > 0 && (
        <Card>
          <h2>Chi theo danh mục trong {data.months.length} tháng</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Danh mục</th>
                  <th scope="col">Xu hướng</th>
                  <th scope="col">Tổng</th>
                </tr>
              </thead>
              <tbody>
                {data.categories.map((c) => {
                  const top = Math.max(...c.months, 1);
                  return (
                    <tr key={c.categoryId}>
                      <td>{c.name}</td>
                      <td>
                        <div className="spark">
                          {c.months.map((amount, i) => {
                            const text = `${formatMonth(data.months[i].month)}: ${formatMoney(amount)}`;
                            return (
                              <i
                                key={data.months[i].month}
                                role="img"
                                aria-label={text}
                                title={text}
                                style={{ height: `${(amount / top) * 100}%` }}
                              />
                            );
                          })}
                        </div>
                      </td>
                      <td>{formatMoney(c.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
export function ReportsTab() {
  const thisMonth = useToday().slice(0, 7);
  const [months, setMonths] = useState<"6" | "12">("6");
  const [endMonth, setEndMonth] = useState(thisMonth);
  const key = useKey("reports");
  const report = useQuery({
    queryKey: key(months, endMonth),
    queryFn: () =>
      getData<ReportOverview>("/reports/overview", { months, endMonth }),
  });
  return (
    <>
      <div className="card-header">
        <MonthPicker value={endMonth} max={thisMonth} onChange={setEndMonth} />
        <Segmented
          label="Khoảng xem"
          items={[
            ["6", "6 tháng"],
            ["12", "12 tháng"],
          ]}
          value={months}
          onChange={setMonths}
        />
      </div>
      <Loaded query={report}>{(data) => <Report data={data} />}</Loaded>
    </>
  );
}
