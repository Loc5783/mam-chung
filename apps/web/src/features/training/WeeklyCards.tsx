import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { chartColors, DataTable, TrendChart } from "../../components/charts";
import { Card, EmptyState, IconButton, Loaded } from "../../components/ui";
import { shiftDay, shortDay } from "../../lib/day";
import { formatNumber } from "../../lib/format";
import { useSeen } from "../../lib/motion";
import { muscleGroups, useTraining } from "./api";
import { Range, TrainingWeek } from "./types";
/** Sets a week per muscle group that reviews of studies find work for growth. */
const low = 10;
const high = 20;
/** The meters run from 0 to this many sets. */
const scale = 25;
const mainGroups = muscleGroups.filter((g) => g !== "Toàn thân");
const weekLabel = (week: string) =>
  `${shortDay(week)} – ${shortDay(shiftDay(week, 6))}`;
const formatKg = (kg: number) => `${formatNumber(Math.round(kg))} kg`;
const formatTonnes = (kg: number) =>
  kg >= 1000 ? `${formatNumber(Math.round(kg / 100) / 10)} tấn` : formatKg(kg);
function status(sets: number) {
  if (sets < low) return ["low", "Chưa đủ"] as const;
  if (sets <= high) return ["ok", "Trong khoảng khuyên"] as const;
  return ["high", "Nhiều hơn khuyên"] as const;
}
function SetsCard({ weeks }: { weeks: TrainingWeek[] }) {
  const id = useId();
  const [ref, seen] = useSeen<HTMLUListElement>();
  // Kept by date, so a new range still shows the same week when it can.
  const [chosen, setChosen] = useState<string | null>(null);
  const found = weeks.findIndex((w) => w.week === chosen);
  const index = found >= 0 ? found : weeks.length - 1;
  const week = weeks[index];
  const others = week.groups
    .map((g) => g.group)
    .filter((g) => !mainGroups.includes(g));
  const rows = [...mainGroups, ...others].map(
    (group) =>
      week.groups.find((g) => g.group === group) ?? {
        group,
        sets: 0,
        volume: 0,
      },
  );
  return (
    <Card aria-labelledby={id}>
      <div className="card-header">
        <h2 id={id}>Số hiệp mỗi nhóm cơ</h2>
        <div className="week-nav">
          <IconButton
            label="Tuần trước"
            disabled={index === 0}
            onClick={() => setChosen(weeks[index - 1].week)}
          >
            <ChevronLeft size={18} />
          </IconButton>
          <span>
            {weekLabel(week.week)}
            {index === weeks.length - 1 && " (tuần này)"}
          </span>
          <IconButton
            label="Tuần sau"
            disabled={index === weeks.length - 1}
            onClick={() => setChosen(weeks[index + 1].week)}
          >
            <ChevronRight size={18} />
          </IconButton>
        </div>
      </div>
      <p className="muted">
        Các tổng hợp nghiên cứu thấy {low}–{high} hiệp mỗi nhóm cơ mỗi tuần là
        mức hiệu quả để tăng cơ (vùng tô nhạt). Chỉ tính hiệp đã làm, không tính
        hiệp khởi động.
      </p>
      <ul className={seen ? "meters" : "meters unseen"} ref={ref}>
        {rows.map(({ group, sets, volume }, i) => {
          const [tone, text] = status(sets);
          return (
            <li key={group} className={`meter-row ${tone}`}>
              <span className="meter-head">
                <b>{group}</b>
                <span className="meter-status">{text}</span>
              </span>
              <span className="meter-value">
                {sets} hiệp <span className="muted">· {formatKg(volume)}</span>
              </span>
              <span className="meter" aria-hidden="true">
                <span className="meter-band" />
                <span
                  className="meter-fill"
                  style={{
                    width: `${(Math.min(sets, scale) / scale) * 100}%`,
                    animationDelay: `${i * 70}ms`,
                  }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
function VolumeCard({ weeks }: { weeks: TrainingWeek[] }) {
  const id = useId();
  const current = weeks[weeks.length - 1];
  const previous = weeks.at(-2);
  const change =
    previous && previous.volume > 0
      ? Math.round(((current.volume - previous.volume) / previous.volume) * 100)
      : null;
  return (
    <Card aria-labelledby={id}>
      <h2 id={id}>Khối lượng mỗi tuần</h2>
      <dl className="stats">
        <div className="stat">
          <dt>Tuần này</dt>
          <dd>
            {formatKg(current.volume)}
            <small>
              {current.sets} hiệp, {current.sessions} buổi
            </small>
          </dd>
        </div>
        {previous && (
          <div className="stat">
            <dt>Tuần trước</dt>
            <dd>
              {formatKg(previous.volume)}
              <small>
                {previous.sets} hiệp, {previous.sessions} buổi
              </small>
            </dd>
          </div>
        )}
        {change !== null && (
          <div className="stat">
            <dt>Thay đổi</dt>
            <dd>{`${change > 0 ? "+" : ""}${formatNumber(change)}%`}</dd>
          </div>
        )}
      </dl>
      <p className="muted">
        Khối lượng là tổng số kg × số lần của mọi hiệp. Tuần này tính tới hôm
        nay.
      </p>
      <TrendChart
        kind="bar"
        label="Khối lượng mỗi tuần, số liệu ở bảng bên dưới"
        data={weeks.map((w) => ({ week: w.week, volume: w.volume }))}
        x="week"
        series={[
          { key: "volume", name: "Khối lượng", color: chartColors.training },
        ]}
        formatX={shortDay}
        formatTipX={(w) => `Tuần ${weekLabel(w)}`}
        formatY={formatTonnes}
        formatTipY={formatKg}
      />
      <DataTable
        head={["Tuần", "Số buổi", "Số hiệp", "Khối lượng"]}
        rows={weeks.map((w) => [
          weekLabel(w.week),
          String(w.sessions),
          String(w.sets),
          formatKg(w.volume),
        ])}
      />
    </Card>
  );
}
export function WeeklyCards({ range }: { range: Range }) {
  const weekly = useTraining<{ weeks: TrainingWeek[] }>("progress/weekly", {
    range,
  });
  return (
    <Loaded query={weekly}>
      {({ weeks }) =>
        weeks.some((w) => w.sets) ? (
          <>
            <SetsCard weeks={weeks} />
            <VolumeCard weeks={weeks} />
          </>
        ) : (
          <Card>
            <h2>Số hiệp và khối lượng mỗi tuần</h2>
            <EmptyState>Chưa có hiệp tạ nào trong khoảng đã chọn.</EmptyState>
          </Card>
        )
      }
    </Loaded>
  );
}
