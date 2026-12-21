import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  chartColors,
  DataTable,
  Donut,
  TrendChart,
} from "../../components/charts";
import {
  Card,
  CountUp,
  EmptyState,
  Loaded,
  Segmented,
} from "../../components/ui";
import { formatDay, shiftDay, shortDay } from "../../lib/day";
import { getData, useKey } from "../../lib/query";
import { TodoStatsData } from "./types";
type Days = "7" | "30" | "90";
const count = (value: number) => `${value} việc`;
/** Ninety separate days are unreadable, so they are added up by week. */
function byWeek(days: TodoStatsData["days"]) {
  const weeks: TodoStatsData["days"] = [];
  // Counted back from today, so only the oldest week can be short.
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end);
    weeks.unshift({
      date: week[0].date,
      done: week.reduce((sum, d) => sum + d.done, 0),
      open: week.reduce((sum, d) => sum + d.open, 0),
    });
  }
  return weeks;
}
function Stats({ data, range }: { data: TodoStatsData; range: Days }) {
  const { overdue, today, upcoming, noDeadline } = data.open;
  const open = overdue + today + upcoming + noDeadline;
  if (!data.done && !open)
    return <EmptyState>Chưa có việc nào để thống kê.</EmptyState>;
  const parts = [
    { name: "Đã làm", value: data.done, color: chartColors.done },
    { name: "Chưa làm", value: open, color: chartColors.open },
  ].filter((p) => p.value > 0);
  const waiting = [
    { name: "Quá hạn", value: overdue, color: chartColors.open },
    { name: "Hạn hôm nay", value: today, color: "#c98a1b" },
    { name: "Chưa tới hạn", value: upcoming, color: "#8b6fe8" },
    { name: "Không đặt hạn", value: noDeadline, color: "#a99fd0" },
  ].filter((p) => p.value > 0);
  const total = data.done + open;
  const weekly = range === "90";
  const points = weekly ? byWeek(data.days) : data.days;
  const name = (day: string) =>
    weekly
      ? `${shortDay(day)} đến ${shortDay(shiftDay(day, 6))}`
      : formatDay(day);
  return (
    <>
      <Card>
        <dl className="stats">
          <div className="stat">
            <dt>Đã làm trong {range} ngày</dt>
            <dd>
              <CountUp value={data.done} format={(v) => count(Math.round(v))} />
              {data.onTime + data.late > 0 && (
                <small>
                  {data.onTime} đúng hạn, {data.late} trễ hạn
                </small>
              )}
            </dd>
          </div>
          <div className="stat">
            <dt>Chưa làm</dt>
            <dd>
              <CountUp value={open} format={(v) => count(Math.round(v))} />
              {overdue > 0 && <small>{overdue} việc đã quá hạn</small>}
            </dd>
          </div>
          <div className="stat">
            <dt>Tỉ lệ đã làm</dt>
            <dd>
              {Math.round((data.done / total) * 100)}%
              <small>
                {data.done} trong {total} việc
              </small>
            </dd>
          </div>
        </dl>
      </Card>
      <div className="columns">
        <Card>
          <h2>Đã làm và chưa làm</h2>
          <Donut
            label="Tỉ lệ việc đã làm và chưa làm, số liệu ở danh sách bên cạnh"
            center="tổng cộng"
            format={count}
            parts={parts}
          />
        </Card>
        {open > 0 && (
          <Card>
            <h2>Việc chưa làm gồm</h2>
            <Donut
              label="Các loại việc chưa làm, số liệu ở danh sách bên cạnh"
              center="chưa làm"
              format={count}
              parts={waiting}
            />
          </Card>
        )}
      </div>
      <Card>
        <h2>Theo {weekly ? "từng tuần" : "từng ngày"}</h2>
        <p className="muted">
          Việc đã làm tính vào ngày bạn tick xong. Việc chưa làm tính vào ngày
          đến hạn.
        </p>
        <TrendChart
          kind="bar"
          stacked
          label={`Việc đã làm và chưa làm trong ${range} ngày, số liệu ở bảng bên dưới`}
          data={points}
          x="date"
          series={[
            { key: "done", name: "Đã làm", color: chartColors.done },
            { key: "open", name: "Chưa làm", color: chartColors.open },
          ]}
          formatX={shortDay}
          formatTipX={name}
          formatY={(v) => (Number.isInteger(v) ? String(v) : "")}
          formatTipY={count}
        />
        <DataTable
          head={[weekly ? "Tuần" : "Ngày", "Đã làm", "Chưa làm"]}
          rows={points
            .filter((p) => p.done || p.open)
            .map((p) => [name(p.date), String(p.done), String(p.open)])}
        />
      </Card>
    </>
  );
}
export function TodoStats() {
  const [range, setRange] = useState<Days>("30");
  const key = useKey("todos");
  const stats = useQuery({
    queryKey: key("stats", range),
    queryFn: () => getData<TodoStatsData>("/todos/stats", { days: range }),
  });
  return (
    <>
      <Segmented
        label="Khoảng xem"
        items={[
          ["7", "7 ngày"],
          ["30", "30 ngày"],
          ["90", "90 ngày"],
        ]}
        value={range}
        onChange={setRange}
      />
      <Loaded query={stats}>
        {(data) => <Stats data={data} range={range} />}
      </Loaded>
    </>
  );
}
