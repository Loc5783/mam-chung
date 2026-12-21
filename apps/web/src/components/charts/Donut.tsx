import { useState } from "react";
import { formatNumber } from "../../lib/format";
import { useSeen } from "../../lib/motion";
import { CountUp } from "../ui";
export type DonutPart = { name: string; value: number; color?: string };
/** Neighbours, also across the seam, stay apart for colour-blind readers. */
const colors = ["#e8619f", "#4e9cf0", "#c98a1b", "#8b6fe8"];
const restColor = "#a99fd0";
const gap = 0.8;
/**
 * A ring with its parts listed next to it. The four largest get their own
 * colour; smaller ones share one slice but keep their own row.
 */
export function Donut({
  label,
  parts,
  center,
  total,
  format,
  firstColor = 0,
}: {
  label: string;
  parts: DonutPart[];
  /** Words under the number in the middle. */
  center: string;
  total?: (value: number) => string;
  format: (value: number) => string;
  firstColor?: number;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const sum = parts.reduce((all, p) => all + p.value, 0);
  const share = (value: number) => (value / sum) * 100;
  const percent = (value: number) =>
    `${formatNumber(Math.round(share(value) * 10) / 10)}%`;
  const rows = parts.map((p, i) => ({
    ...p,
    slice: p.color ? i : Math.min(i, 4),
    color: p.color ?? (i < 4 ? colors[(i + firstColor) % 4] : restColor),
  }));
  const slices: { color: string; from: number; size: number }[] = [];
  let from = 0;
  for (const row of rows) {
    const size = share(row.value);
    if (slices[row.slice]) slices[row.slice].size += size;
    else slices.push({ color: row.color, from, size });
    from += size;
  }
  const inSlice = rows.filter((r) => r.slice === active);
  const chosen = active !== null && inSlice.length > 0;
  const chosenValue = inSlice.reduce((all, r) => all + r.value, 0);
  const leave = () => setActive(null);
  return (
    <div className={seen ? "donut" : "donut unseen"} ref={ref}>
      <div className="donut-ring" role="img" aria-label={label}>
        <svg viewBox="0 0 120 120" onPointerLeave={leave}>
          <g className="donut-turn">
            {slices.map((s, i) => (
              <circle
                key={i}
                cx="60"
                cy="60"
                r="47"
                pathLength="100"
                className={active === i ? "on" : chosen ? "off" : undefined}
                stroke={s.color}
                strokeDasharray={
                  slices.length === 1
                    ? "100 0"
                    : `${Math.max(s.size - gap, 0.5)} 100`
                }
                strokeDashoffset={-s.from}
                style={{ animationDelay: `${i * 130}ms` }}
                onPointerEnter={() => setActive(i)}
              />
            ))}
          </g>
        </svg>
        <div className="donut-center">
          {chosen ? (
            <>
              <b>{percent(chosenValue)}</b>
              <small>
                {inSlice.length > 1 ? "Các mục còn lại" : inSlice[0].name}
              </small>
            </>
          ) : (
            <>
              <b>{seen && <CountUp value={sum} format={total ?? format} />}</b>
              <small>{center}</small>
            </>
          )}
        </div>
      </div>
      <ul className="donut-list" onPointerLeave={leave}>
        {rows.map((r, i) => (
          <li
            key={r.name}
            className={active === r.slice ? "on" : chosen ? "off" : undefined}
            style={{ animationDelay: `${200 + i * 90}ms` }}
            onPointerEnter={() => setActive(r.slice)}
          >
            <i style={{ background: r.color }} />
            <span>{r.name}</span>
            <span className="money">{format(r.value)}</span>
            <span className="muted">{percent(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
