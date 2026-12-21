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
import { BodyWeight, Range } from "./types";
export function WeightTab() {
  const today = useToday();
  const [range, setRange] = useState<Range>("90d");
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const list = useTraining<{ items: BodyWeight[] }>("body-weight", { range });
  const weight = parseDecimal(text);
  const valid = weight > 0 && weight <= 500 && !!date && date <= today;
  const save = useSave(
    () => apiClient.put(`/training/body-weight/${date}`, { weight }),
    {
      refresh: trainingData,
      message: "Đã lưu cân nặng.",
      onDone: () => setText(""),
    },
  );
  const remove = useSave(
    (day: string) => apiClient.delete(`/training/body-weight/${day}`),
    { refresh: trainingData, message: "Đã xóa." },
  );
  return (
    <>
      <Card>
        <form
          className="form"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (valid) save.mutate();
          }}
        >
          <div className="form-row">
            <label>
              Cân nặng (kg)
              <input
                inputMode="decimal"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <label>
              Ngày
              <input
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
          <ErrorText error={save.error} />
          <div className="form-actions">
            <Button type="submit" disabled={!valid || save.isPending}>
              Lưu cân nặng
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
                <TrendChart
                  kind="line"
                  label="Cân nặng theo ngày, số liệu ở danh sách bên dưới"
                  data={items}
                  x="date"
                  series={[
                    {
                      key: "weight",
                      name: "Cân nặng",
                      color: chartColors.training,
                    },
                  ]}
                  formatX={shortDay}
                  formatTipX={formatDay}
                  formatY={(v) => `${formatNumber(v)} kg`}
                />
                <ul className="rows">
                  {[...items].reverse().map((item) => (
                    <li key={item.date}>
                      <span className="row-main">{formatDay(item.date)}</span>
                      <span className="money">
                        {formatNumber(item.weight)} kg
                      </span>
                      <IconButton
                        label={`Xóa cân nặng ngày ${formatDay(item.date)}`}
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
              <EmptyState>Chưa có số cân trong khoảng đã chọn.</EmptyState>
            )
          }
        </Loaded>
      </Card>
    </>
  );
}
