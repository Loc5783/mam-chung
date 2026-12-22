import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type RectangleProps,
} from "recharts";
import { isCalm } from "../../lib/motion";
/** One column, springing up a little after the one before it. */
function Column(props: unknown) {
  const { index = 0, ...shape } = props as RectangleProps & { index?: number };
  return (
    <g className="column" style={{ animationDelay: `${index * 22}ms` }}>
      <Rectangle {...shape} />
    </g>
  );
}
type Series = { key: string; name: string; color: string };
export type TrendChartProps = {
  kind: "bar" | "line";
  /** Bars of one day on top of each other instead of side by side. */
  stacked?: boolean;
  label: string;
  data: Record<string, string | number>[];
  /** Field holding the x value. */
  x: string;
  series: Series[];
  formatX: (value: string) => string;
  formatTipX?: (value: string) => string;
  formatY: (value: number) => string;
  formatTipY?: (value: number) => string;
};
const tick = { fill: "#c9bdf2", fontSize: 12 };
export default function TrendChart({
  kind,
  stacked,
  label,
  data,
  x,
  series,
  formatX,
  formatTipX = formatX,
  formatY,
  formatTipY = formatY,
}: TrendChartProps) {
  const isBar = kind === "bar";
  const animate = !isCalm();
  const Chart = isBar ? BarChart : LineChart;
  return (
    <div>
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => (
            <span key={s.key}>
              <i style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div className="chart" role="img" aria-label={label}>
        <ResponsiveContainer>
          <Chart
            // New data plays the columns again.
            key={isBar ? data.map((d) => d[x]).join() : undefined}
            data={data}
            barGap={2}
            margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="#40337f" />
            <XAxis
              dataKey={x}
              tickFormatter={formatX}
              tickLine={false}
              axisLine={{ stroke: "#6a5bb0" }}
              tick={tick}
              minTickGap={16}
              padding={isBar ? undefined : { left: 20, right: 12 }}
            />
            <YAxis
              width={60}
              tickFormatter={formatY}
              tickLine={false}
              axisLine={false}
              tick={tick}
              domain={isBar ? [0, "auto"] : ["auto", "auto"]}
            />
            <Tooltip
              cursor={isBar ? { fill: "#352870" } : { stroke: "#6a5bb0" }}
              content={({ active, payload, label: value }) =>
                active && payload?.length ? (
                  <div className="chart-tip">
                    <b>{formatTipX(String(value))}</b>
                    {payload.map((p) => (
                      <div key={String(p.dataKey)}>
                        {p.name}: {formatTipY(Number(p.value))}
                      </div>
                    ))}
                  </div>
                ) : null
              }
            />
            {series.map((s) =>
              isBar ? (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  fill={s.color}
                  maxBarSize={22}
                  stackId={stacked ? "all" : undefined}
                  stroke={stacked ? "#1e1940" : undefined}
                  radius={stacked ? 3 : [4, 4, 0, 0]}
                  shape={Column}
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{
                    r: 4,
                    fill: s.color,
                    stroke: "#1e1940",
                    strokeWidth: 2,
                  }}
                  isAnimationActive={animate}
                  animationDuration={1300}
                />
              ),
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
