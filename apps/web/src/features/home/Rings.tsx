import { ReactNode, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Dumbbell, LucideIcon, Wallet } from "lucide-react";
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
  /** More to show under the numbers, such as the last workout's exercises. */
  extra?: ReactNode;
};
const radii = [148, 118, 88];
const stars = [
  [20, 42, 1.6],
  [320, 26, 2.2],
  [329, 278, 1.5],
  [11, 266, 2.1],
  [51, 329, 1.4],
  [283, 329, 1.8],
];
/** A small badge at twelve o'clock of each ring, drawn around (0, 0). */
const badges = {
  finance:
    "M-4.5 -3 h9 a1.5 1.5 0 0 1 1.5 1.5 v3 a1.5 1.5 0 0 1 -1.5 1.5 h-9 a1.5 1.5 0 0 1 -1.5 -1.5 v-3 a1.5 1.5 0 0 1 1.5 -1.5 Z M2 0 h2",
  fitness: "M-5 0 h10 M-4 -3 v6 M4 -3 v6 M-6 -2 v4 M6 -2 v4",
  tasks: "M-4 0.5 l2.5 2.5 l5 -5.5",
};
const icons: Record<Ring["section"], LucideIcon> = {
  finance: Wallet,
  fitness: Dumbbell,
  tasks: CheckCircle2,
};
function Stat({ ring }: { ring: Ring }) {
  const shown = useCountUp(ring.value);
  const Icon = icons[ring.section];
  return (
    <div className="stat-card">
      <Link className="stat-link" to={ring.to}>
        <span className="stat-label">
          <i className="pulse-dot" aria-hidden="true" />
          {ring.label}
        </span>
        <strong>{ring.format(shown)}</strong>
        <span className="muted">{ring.detail}</span>
      </Link>
      <span className="stat-icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      {ring.extra}
    </div>
  );
}
/** The three parts of the app as three glowing rings around the centre. */
export function Rings({
  rings,
  children,
}: {
  rings: Ring[];
  /** What sits in the middle of the rings. */
  children: ReactNode;
}) {
  const [drawn, setDrawn] = useState(false);
  const [active, setActive] = useState("");
  const glow = `glow${useId().replace(/:/g, "")}`;
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="rings">
      <div className="ring-figure">
        <svg viewBox="0 0 340 340" aria-hidden="true" data-active={active}>
          <defs>
            <filter id={glow} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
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
              <circle className="ring-track" cx="170" cy="170" r={radii[i]} />
              <circle
                className="ring-value"
                cx="170"
                cy="170"
                r={radii[i]}
                pathLength={1}
                filter={`url(#${glow})`}
                style={{
                  strokeDashoffset: drawn ? 1 - ring.part : 1,
                  opacity: ring.part ? 1 : 0,
                  transitionDelay: `${i * 0.12}s`,
                }}
              />
              <g
                className="ring-badge"
                transform={`translate(170 ${170 - radii[i]})`}
              >
                <circle r="11" />
                <path d={badges[ring.section]} />
              </g>
            </g>
          ))}
        </svg>
        {children}
      </div>
      <ul className="ring-stats">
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
