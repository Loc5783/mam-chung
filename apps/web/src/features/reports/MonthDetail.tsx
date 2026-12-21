import {
  chartColors,
  DataTable,
  Donut,
  TrendChart,
} from "../../components/charts";
import { Card, CountUp, EmptyState, Loaded } from "../../components/ui";
import { formatDay, formatMonth, shortDay, useToday } from "../../lib/day";
import { formatMoney, formatShortMoney } from "../../lib/format";
import { useLedgerSummary } from "../ledger/api";
import type { EntryType, LedgerSummary } from "../ledger/types";
import type { ReportOverview } from "./ReportsTab";
function Breakdown({
  title,
  empty,
  type,
  summary,
}: {
  title: string;
  empty: string;
  type: EntryType;
  summary: LedgerSummary;
}) {
  const items = summary.byCategory
    .filter((c) => c.type === type)
    .sort((a, b) => b.amount - a.amount);
  return (
    <Card>
      <h2>{title}</h2>
      {items.length ? (
        <Donut
          label={`${title}, số liệu ở danh sách bên cạnh`}
          center={type === "expense" ? "tổng chi" : "tổng thu"}
          format={formatMoney}
          firstColor={type === "expense" ? 0 : 1}
          parts={items.map((c) => ({ name: c.name, value: c.amount }))}
        />
      ) : (
        <p className="muted">{empty}</p>
      )}
    </Card>
  );
}
const flows = [
  { key: "expense", name: "Tiền ra", color: chartColors.expense },
  { key: "income", name: "Tiền vào", color: chartColors.income },
] as const;
/** One month in detail: day by day, then where money went and came from. */
export function MonthDetail({ data }: { data: ReportOverview }) {
  const today = useToday();
  const summary = useLedgerSummary(data.endMonth);
  const month = data.months.at(-1)!;
  const name = formatMonth(data.endMonth);
  if (!month.income && !month.expense)
    return (
      <Card>
        <h2>Từng ngày trong tháng {name}</h2>
        <EmptyState>
          Tháng {name} chưa có khoản nào. Lùi về tháng trước để xem chi tiết.
        </EmptyState>
      </Card>
    );
  // The current month is averaged over the days gone by, not the whole month.
  const passed = data.days.filter((d) => d.date <= today).length;
  const peak = data.days.reduce((a, b) => (b.expense > a.expense ? b : a));
  return (
    <>
      <Card>
        <h2>Từng ngày trong tháng {name}</h2>
        <dl className="stats">
          <div className="stat">
            <dt>{month.net < 0 ? "Chi nhiều hơn thu" : "Còn lại"}</dt>
            <dd>
              <CountUp value={Math.abs(month.net)} format={formatMoney} />
            </dd>
          </div>
          <div className="stat">
            <dt>Trung bình chi mỗi ngày</dt>
            <dd>
              <CountUp
                value={Math.round(month.expense / passed)}
                format={formatMoney}
              />
            </dd>
          </div>
          {peak.expense > 0 && (
            <div className="stat">
              <dt>Ngày chi nhiều nhất</dt>
              <dd>
                <CountUp value={peak.expense} format={formatMoney} />
                <small>{formatDay(peak.date)}</small>
              </dd>
            </div>
          )}
        </dl>
        {/* Apart, because one salary would flatten every day's spending. */}
        {flows
          .filter(({ key }) => month[key] > 0)
          .map(({ key, name: flow, color }) => (
            <div key={key}>
              <h3>{flow}</h3>
              <TrendChart
                kind="bar"
                label={`${flow} từng ngày tháng ${name}, số liệu ở bảng bên dưới`}
                data={data.days}
                x="date"
                series={[{ key, name: flow, color }]}
                formatX={shortDay}
                formatTipX={formatDay}
                formatY={formatShortMoney}
                formatTipY={formatMoney}
              />
            </div>
          ))}
        <DataTable
          head={["Ngày", "Tiền vào", "Tiền ra"]}
          rows={data.days
            .filter((d) => d.income || d.expense)
            .map((d) => [
              formatDay(d.date),
              formatMoney(d.income),
              formatMoney(d.expense),
            ])}
        />
      </Card>
      <Loaded query={summary}>
        {(s) => (
          <div className="columns">
            <Breakdown
              title="Tiền ra đi đâu"
              empty="Tháng này chưa chi khoản nào."
              type="expense"
              summary={s}
            />
            <Breakdown
              title="Tiền vào từ đâu"
              empty="Tháng này chưa thu khoản nào."
              type="income"
              summary={s}
            />
          </div>
        )}
      </Loaded>
    </>
  );
}
