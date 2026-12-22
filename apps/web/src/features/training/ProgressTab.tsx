import { useState } from "react";
import { chartColors, DataTable, TrendChart } from "../../components/charts";
import { Card, EmptyState, Loaded, Segmented } from "../../components/ui";
import { formatDay, shortDay } from "../../lib/day";
import { formatNumber, formatPace } from "../../lib/format";
import {
  formatSet,
  muscleGroups,
  useExercises,
  useTraining,
  useTrainingSummary,
} from "./api";
import { BodyEntry, Range, RunningProgress, StrengthProgress } from "./types";
import { WeeklyCards } from "./WeeklyCards";
export function RangePicker({
  value,
  onChange,
}: {
  value: Range;
  onChange: (value: Range) => void;
}) {
  return (
    <Segmented
      label="Khoảng xem"
      items={[
        ["30d", "30 ngày"],
        ["90d", "90 ngày"],
        ["1y", "1 năm"],
        ["all", "Tất cả"],
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
function Strength({ range }: { range: Range }) {
  const exercises = useExercises();
  const last = useTrainingSummary().data?.last;
  const [chosen, setChosen] = useState("");
  const items = exercises.data?.items ?? [];
  const recent = last?.kind === "strength" ? last.exercises[0].exerciseId : "";
  const exerciseId =
    chosen ||
    (items.some((e) => e.id === recent) ? recent : (items[0]?.id ?? ""));
  const progress = useTraining<StrengthProgress>(
    "progress/strength",
    { exerciseId, range },
    !!exerciseId,
  );
  const bodyWeight = [
    ...(useTraining<{ items: BodyEntry[] }>("body-weight", { range: "all" })
      .data?.items ?? []),
  ]
    .reverse()
    .find((e) => e.weight)?.weight;
  return (
    <Card>
      <div className="card-header">
        <h2>Tập tạ</h2>
        <select
          aria-label="Bài tập"
          className="auto-width"
          value={exerciseId}
          onChange={(e) => setChosen(e.target.value)}
        >
          {muscleGroups.map((group) => (
            <optgroup key={group} label={group}>
              {items
                .filter((e) => e.muscleGroup === group)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>
      <Loaded query={exercises}>
        {() => (
          <Loaded query={progress}>
            {(data) => {
              // Exercises done without weights are followed by reps instead.
              const lifted = data.points.some((p) => p.weight > 0);
              const best = data.bestE1rm;
              return (
                <>
                  <dl className="stats">
                    {best && (
                      <div className="stat">
                        <dt>1RM ước tính cao nhất</dt>
                        <dd>
                          {formatNumber(best.e1rm)} kg
                          <small>
                            {formatSet(best)}, {formatDay(best.date)}
                          </small>
                        </dd>
                      </div>
                    )}
                    {data.record && (
                      <div className="stat">
                        <dt>Hiệp nặng nhất</dt>
                        <dd>
                          {formatSet(data.record)}
                          <small>{formatDay(data.record.date)}</small>
                        </dd>
                      </div>
                    )}
                    {best && bodyWeight && (
                      <div className="stat">
                        <dt>So với cân nặng</dt>
                        <dd>
                          {formatNumber(
                            Math.round((best.e1rm / bodyWeight) * 100) / 100,
                          )}{" "}
                          lần
                          <small>cân nặng {formatNumber(bodyWeight)} kg</small>
                        </dd>
                      </div>
                    )}
                  </dl>
                  {data.points.length ? (
                    <>
                      <p className="muted">
                        {lifted
                          ? "1RM ước tính mỗi ngày: mức tạ nâng được 1 lần, tính theo Epley, kg × (1 + số lần ÷ 30). Chính xác nhất khi hiệp từ 12 lần trở xuống."
                          : "Số lần nhiều nhất mỗi ngày."}
                      </p>
                      <TrendChart
                        kind="line"
                        label={`Tiến bộ ${data.name}, số liệu ở bảng bên dưới`}
                        data={data.points}
                        x="date"
                        series={[
                          {
                            key: lifted ? "e1rm" : "reps",
                            name: lifted ? "1RM ước tính" : "Số lần",
                            color: chartColors.training,
                          },
                        ]}
                        formatX={shortDay}
                        formatTipX={formatDay}
                        formatY={(v) =>
                          `${formatNumber(v)} ${lifted ? "kg" : "lần"}`
                        }
                      />
                      <DataTable
                        head={
                          lifted
                            ? ["Ngày", "Hiệp nặng nhất", "1RM ước tính"]
                            : ["Ngày", "Hiệp tốt nhất"]
                        }
                        rows={data.points.map((p) =>
                          lifted
                            ? [
                                formatDay(p.date),
                                formatSet(p),
                                `${formatNumber(p.e1rm)} kg`,
                              ]
                            : [formatDay(p.date), formatSet(p)],
                        )}
                      />
                    </>
                  ) : (
                    <EmptyState>
                      Chưa có lần tập bài này trong khoảng đã chọn.
                    </EmptyState>
                  )}
                </>
              );
            }}
          </Loaded>
        )}
      </Loaded>
    </Card>
  );
}
function Running({ range }: { range: Range }) {
  const progress = useTraining<RunningProgress>("progress/running", { range });
  return (
    <Card>
      <h2>Chạy bộ</h2>
      <Loaded query={progress}>
        {(data) =>
          data.points.length ? (
            <>
              <dl className="stats">
                <div className="stat">
                  <dt>Số buổi</dt>
                  <dd>{data.totalRuns}</dd>
                </div>
                <div className="stat">
                  <dt>Tổng quãng đường</dt>
                  <dd>{formatNumber(data.totalDistanceKm)} km</dd>
                </div>
                {data.longest && (
                  <div className="stat">
                    <dt>Xa nhất</dt>
                    <dd>
                      {formatNumber(data.longest.distanceKm)} km
                      <small>{formatDay(data.longest.date)}</small>
                    </dd>
                  </div>
                )}
              </dl>
              <div className="columns">
                <div>
                  <h3>Quãng đường</h3>
                  <TrendChart
                    kind="bar"
                    label="Quãng đường từng buổi, số liệu ở bảng bên dưới"
                    data={data.points}
                    x="date"
                    series={[
                      {
                        key: "distanceKm",
                        name: "Quãng đường",
                        color: chartColors.training,
                      },
                    ]}
                    formatX={shortDay}
                    formatTipX={formatDay}
                    formatY={(v) => `${formatNumber(v)} km`}
                  />
                </div>
                <div>
                  <h3>Tốc độ (thấp hơn là nhanh hơn)</h3>
                  <TrendChart
                    kind="line"
                    label="Tốc độ từng buổi, số liệu ở bảng bên dưới"
                    data={data.points}
                    x="date"
                    series={[
                      {
                        key: "paceSecondsPerKm",
                        name: "Tốc độ",
                        color: chartColors.training,
                      },
                    ]}
                    formatX={shortDay}
                    formatTipX={formatDay}
                    formatY={(v) => formatPace(Math.round(v))}
                  />
                </div>
              </div>
              <DataTable
                head={["Ngày", "Quãng đường", "Tốc độ"]}
                rows={data.points.map((p) => [
                  formatDay(p.date),
                  `${formatNumber(p.distanceKm)} km`,
                  formatPace(p.paceSecondsPerKm),
                ])}
              />
            </>
          ) : (
            <EmptyState>Chưa có buổi chạy trong khoảng đã chọn.</EmptyState>
          )
        }
      </Loaded>
    </Card>
  );
}
export function ProgressTab() {
  const [range, setRange] = useState<Range>("90d");
  return (
    <>
      <RangePicker value={range} onChange={setRange} />
      <Strength range={range} />
      <WeeklyCards range={range} />
      <Running range={range} />
    </>
  );
}
