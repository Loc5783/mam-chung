import { lazy, Suspense } from "react";
import { useSeen } from "../../lib/motion";
import { Skeleton } from "../ui";
import type { TrendChartProps } from "./TrendChart";
export { Donut } from "./Donut";
const Chart = lazy(() => import("./TrendChart"));
/** Loads the chart library, and starts drawing, once the chart is on screen. */
export function TrendChart(props: TrendChartProps) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="chart-slot">
      {seen && (
        <Suspense fallback={<Skeleton />}>
          <Chart {...props} />
        </Suspense>
      )}
    </div>
  );
}
/** Checked for contrast and colour blindness on the card background. */
export const chartColors = {
  income: "#4e9cf0",
  expense: "#e8619f",
  left: "#1c8a63",
  training: "#25af8b",
  done: "#4e9cf0",
  open: "#e8619f",
};
/** The same numbers as a chart, for reading exactly or with a screen reader. */
export function DataTable({
  head,
  rows,
}: {
  head: string[];
  rows: string[][];
}) {
  return (
    <details>
      <summary>Bảng số liệu</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {head.map((text) => (
                <th scope="col" key={text}>
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((text, j) => (
                  <td key={j}>{text}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
