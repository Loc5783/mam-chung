import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCountUp } from "../../lib/motion";
export type Ring = {
  section: "finance" | "fitness" | "tasks";
  to: string;
  label: string;
  value: number;
  format: (value: number) => string;
  detail: string;
  /** How full the ring is, from 0 to 1. */
  part: number;
};
const radii = [104, 78, 52];
const stars = [
  [14, 30, 1.6],
  [226, 18, 2.2],
  [232, 196, 1.5],
  [8, 188, 2.1],
  [36, 232, 1.4],
  [200, 232, 1.8],
];
function Stat({ ring }: { ring: Ring }) {
  const shown = useCountUp(ring.value);
  return (
    <Link className="ring-stat" to={ring.to}>
      <span>{ring.label}</span>
      <strong>{ring.format(shown)}</strong>
      <span className="muted">{ring.detail}</span>
    </Link>
  );
}
/** The three parts of the app as three rings; each also links to its page. */
export function Rings({ rings, today }: { rings: Ring[]; today: string }) {
  const [drawn, setDrawn] = useState(false);
  const [active, setActive] = useState("");
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString("vi-VN", {
    weekday: "long",
    timeZone: "UTC",
  });
  return (
    <div className="rings">
      <svg viewBox="0 0 240 240" aria-hidden="true" data-active={active}>
        {stars.map(([cx, cy, r], i) => (
          <circle
            key={i}
            className="star"
            cx={cx}
            cy={cy}
            r={r}
            style={{ animationDelay: `${i * -0.9}s` }}
          />
        ))}
        {rings.map((ring, i) => (
          <g
            key={ring.section}
            data-section={ring.section}
            className={active === ring.section ? "ring-on" : ""}
          >
            <circle className="ring-track" cx="120" cy="120" r={radii[i]} />
            <circle
              className="ring-value"
              cx="120"
              cy="120"
              r={radii[i]}
              pathLength={1}
              style={{
                strokeDashoffset: drawn ? 1 - ring.part : 1,
                opacity: ring.part ? 1 : 0,
                transitionDelay: `${i * 0.12}s`,
              }}
            />
          </g>
        ))}
        <text x="120" y="112" className="ring-weekday">
          {weekday}
        </text>
        <text x="120" y="142" className="ring-day">
          {Number(today.slice(8))}
        </text>
      </svg>
      <ul>
        {rings.map((ring) => (
          <li
            key={ring.section}
            data-section={ring.section}
            onMouseEnter={() => setActive(ring.section)}
            onMouseLeave={() => setActive("")}
            onFocus={() => setActive(ring.section)}
            onBlur={() => setActive("")}
          >
            <Stat ring={ring} />
          </li>
        ))}
      </ul>
    </div>
  );
}
