import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { chartColors, TrendChart } from "../../components/charts";
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  IconButton,
  Loaded,
} from "../../components/ui";
import { apiClient } from "../../lib/apiClient";
import { formatDay, shortDay, useToday } from "../../lib/day";
import { formatNumber, parseDecimal } from "../../lib/format";
import { useSave } from "../../lib/query";
import { trainingData, useTraining } from "./api";
import { RangePicker } from "./ProgressTab";
import { BodyEntry, BodyMeasure, Range } from "./types";
const measures: {
  key: BodyMeasure;
  name: string;
  unit: string;
}[] = [
  { key: "weight", name: "Cân nặng", unit: "kg" },
  { key: "waist", name: "Bụng", unit: "cm" },
  { key: "chest", name: "Ngực", unit: "cm" },
  { key: "shoulders", name: "Vai", unit: "cm" },
  { key: "arm", name: "Bắp tay", unit: "cm" },
  { key: "thigh", name: "Đùi", unit: "cm" },
  { key: "calf", name: "Bắp chân", unit: "cm" },
  { key: "hips", name: "Mông", unit: "cm" },
];
const show = (value: number, unit: string) => `${formatNumber(value)} ${unit}`;
function Trends({ items }: { items: BodyEntry[] }) {
  const [chosen, setChosen] = useState<BodyMeasure>("weight");
  const series = measures
    .map((m) => ({ ...m, points: items.filter((e) => e[m.key] != null) }))
    .filter((m) => m.points.length);
  const current = series.find((m) => m.key === chosen) ?? series[0];
  return (
    <>
      <div className="measures" role="group" aria-label="Chọn số đo để xem">
        {series.map(({ key, name, unit, points }) => {
          const first = points[0];
          const last = points[points.length - 1];
          const change = last[key]! - first[key]!;
          return (
            <button
              type="button"
              key={key}
              aria-pressed={key === current.key}
              onClick={() => setChosen(key)}
            >
              <span>{name}</span>
              <b>{show(last[key]!, unit)}</b>
              <small>
                {points.length > 1
                  ? `${change > 0 ? "+" : ""}${show(change, unit)} từ ${shortDay(first.date)}`
                  : `Đo ${shortDay(last.date)}`}
              </small>
            </button>
          );
        })}
      </div>
      <TrendChart
        kind="line"
        label={`${current.name} theo ngày, số liệu ở danh sách bên dưới`}
        data={current.points}
        x="date"
        series={[
          {
            key: current.key,
            name: current.name,
            color: chartColors.training,
          },
        ]}
        formatX={shortDay}
        formatTipX={formatDay}
        formatY={(v) => show(v, current.unit)}
      />
    </>
  );
}
export function BodyTab() {
  const today = useToday();
  const [range, setRange] = useState<Range>("90d");
  const [edits, setEdits] = useState<Partial<Record<BodyMeasure, string>>>({});
  const [date, setDate] = useState(today);
  const [problem, setProblem] = useState("");
  const list = useTraining<{ items: BodyEntry[] }>("body-weight", { range });
  const all = useTraining<{ items: BodyEntry[] }>("body-weight", {
    range: "all",
  }).data?.items;
  // Opening a day that has numbers shows them, so they can be corrected.
  const stored = all?.find((e) => e.date === date);
  const textOf = (key: BodyMeasure) =>
    edits[key] ?? String(stored?.[key] ?? "").replace(".", ",");
  const lastOf = (key: BodyMeasure) =>
    all?.filter((e) => e.date < date && e[key] != null).at(-1)?.[key];
  const save = useSave(
    (input: Partial<Record<BodyMeasure, number | null>>) =>
      apiClient.put(`/training/body-weight/${date}`, input),
    {
      refresh: trainingData,
      message: "Đã lưu số đo.",
      onDone: () => setEdits({}),
    },
  );
  const remove = useSave(
    (day: string) => apiClient.delete(`/training/body-weight/${day}`),
    { refresh: trainingData, message: "Đã xóa." },
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input: Partial<Record<BodyMeasure, number | null>> = {};
    for (const { key, name, unit } of measures) {
      const text = textOf(key);
      const max = unit === "kg" ? 500 : 300;
      if (text.trim()) {
        const value = parseDecimal(text);
        if (!(value > 0 && value <= max))
          return setProblem(`${name} phải lớn hơn 0 và tối đa ${max} ${unit}.`);
        input[key] = value;
      } else if (stored?.[key] != null) input[key] = null;
    }
    if (!Object.values(input).some((value) => value !== null))
      return setProblem("Nhập ít nhất một số đo.");
    if (!date || date > today)
      return setProblem("Ngày đo phải là hôm nay hoặc trước đó.");
    setProblem("");
    save.mutate(input);
  };
  return (
    <>
      <Card>
        <form className="form" onSubmit={submit} noValidate>
          <p className="muted">
            Đo được chỗ nào ghi chỗ đó. Bụng đo ngang rốn, bắp tay đo lúc gồng,
            tay và chân luôn đo cùng một bên.
          </p>
          <label>
            Ngày
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <div className="form-row">
            {measures.map(({ key, name, unit }) => {
              const last = lastOf(key);
              return (
                <label key={key}>
                  {name} ({unit})
                  <input
                    inputMode="decimal"
                    placeholder={
                      last == null ? "" : `Trước: ${formatNumber(last)}`
                    }
                    value={textOf(key)}
                    onChange={(e) =>
                      setEdits((now) => ({ ...now, [key]: e.target.value }))
                    }
                  />
                </label>
              );
            })}
          </div>
          {problem && (
            <p className="error-box" role="alert">
              {problem}
            </p>
          )}
          <ErrorText error={save.error} />
          <div className="form-actions">
            <Button
              type="submit"
              disabled={!Object.keys(edits).length || save.isPending}
            >
              Lưu số đo
            </Button>
          </div>
        </form>
      </Card>
      <RangePicker value={range} onChange={setRange} />
      <Card>
        <ErrorText error={remove.error} />
        <Loaded query={list}>
          {({ items }) =>
            items.length ? (
              <>
                <Trends items={items} />
                <ul className="rows">
                  {[...items].reverse().map((item) => (
                    <li key={item.date}>
                      <button
                        type="button"
                        className="row-main"
                        aria-label={`Sửa số đo ngày ${formatDay(item.date)}`}
                        onClick={() => {
                          setDate(item.date);
                          setEdits({});
                          setProblem("");
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <span>{formatDay(item.date)}</span>
                        <span className="muted">
                          {measures
                            .filter((m) => item[m.key] != null)
                            .map(
                              (m) => `${m.name} ${show(item[m.key]!, m.unit)}`,
                            )
                            .join(", ")}
                        </span>
                      </button>
                      <IconButton
                        label={`Xóa số đo ngày ${formatDay(item.date)}`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(item.date)}
                      >
                        <Trash2 size={17} />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState>Chưa có số đo trong khoảng đã chọn.</EmptyState>
            )
          }
        </Loaded>
      </Card>
    </>
  );
}
