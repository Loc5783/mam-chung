import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
type Series = { key: string; name: string; color: string };
export type TrendChartProps = {
  kind: "bar" | "line";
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
const tick = { fill: "#626e59", fontSize: 12 };
export default function TrendChart({
  kind,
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
            data={data}
            barGap={2}
            margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="#e8ecdf" />
            <XAxis
              dataKey={x}
              tickFormatter={formatX}
              tickLine={false}
              axisLine={{ stroke: "#c9d0bb" }}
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
              cursor={isBar ? { fill: "#f2f5ea" } : { stroke: "#c9d0bb" }}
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
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{ r: 4, fill: s.color, stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              ),
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
