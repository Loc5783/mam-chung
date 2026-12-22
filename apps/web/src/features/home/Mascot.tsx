import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { burstAt, onCheer, play } from "../../lib/fun";
import { isCalm } from "../../lib/motion";

const quotes = [
  "Hôm nay bạn siêu ngầu luôn! 🌟",
  "Uống ngụm nước rồi chiến tiếp nào! 💧",
  "Cơ chân hôm nay cháy quá trời! 🔥",
  "Tick thêm 1 việc là mình nhảy múa liền! 🌱",
  "Đừng quên mỉm cười nhé! 😊",
  "Mỗi ngày một chút, mầm sẽ thành cây to! 🌳",
];

/**
 * Bé Mầm, the sprout in the middle of the rings. Smiles once a task is done
 * today, blooms when all are done, and holds a dumbbell after a workout today.
 */
export function Mascot({
  happy,
  bloom,
  lifting,
  onTap,
  expanded,
  children,
}: {
  happy: boolean;
  bloom: boolean;
  lifting: boolean;
  /** Runs after the bounce and the quote, to open what Bé Mầm offers. */
  onTap?: () => void;
  /** Whether what Bé Mầm opens is open now. */
  expanded?: boolean;
  /** Shown under Bé Mầm, inside the same button. */
  children?: ReactNode;
}) {
  const [quote, setQuote] = useState("");
  const [shown, setShown] = useState(false);
  const [bouncing, setBouncing] = useState(false);
  const timer = useRef(0);
  const say = useCallback((line: string) => {
    setQuote(line);
    setShown(true);
    if (!isCalm()) setBouncing(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(false), 2800);
  }, []);
  useEffect(() => onCheer(say), [say]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const smile = happy || bloom;
  return (
    <>
      <div role="status" className="bubble" data-shown={shown}>
        {quote}
      </div>
      <button
        type="button"
        className="mascot"
        aria-label="Bé Mầm"
        aria-expanded={expanded}
        title="Chạm vào Bé Mầm để nhờ ghi hộ"
        onClick={(event) => {
          play("pop");
          say(quotes[Math.floor(Math.random() * quotes.length)]);
          burstAt(event.currentTarget, 14, ["#3CE8B5", "#FFD166", "#FF6B9D"]);
          onTap?.();
        }}
      >
        <span
          className={bouncing ? "mascot-body boing" : "mascot-body"}
          onAnimationEnd={(event) => {
            if (event.animationName === "boing") setBouncing(false);
          }}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {bloom && (
              <g transform="translate(50, 14)">
                <circle cx="0" cy="-7" r="5" fill="#FFD166" />
                <circle cx="7" cy="-2" r="5" fill="#FFD166" />
                <circle cx="4" cy="6" r="5" fill="#FFD166" />
                <circle cx="-4" cy="6" r="5" fill="#FFD166" />
                <circle cx="-7" cy="-2" r="5" fill="#FFD166" />
                <circle cx="0" cy="0" r="4.5" fill="#FF6B9D" />
              </g>
            )}
            <path
              d="M50 40 Q50 28 50 24"
              stroke="#22C55E"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              className="leaf-left"
              d="M50 32 C35 28 24 14 34 10 C42 7 49 20 50 32 Z"
              fill="#3CE8B5"
              stroke="#15803D"
              strokeWidth="1.5"
            />
            <path
              className="leaf-right"
              d="M50 32 C65 28 76 14 66 10 C58 7 51 20 50 32 Z"
              fill="#5BF2C4"
              stroke="#15803D"
              strokeWidth="1.5"
            />
            <ellipse
              cx="50"
              cy="65"
              rx="28"
              ry="24"
              fill="#3CE8B5"
              stroke="#149670"
              strokeWidth="2.5"
            />
            <ellipse
              cx="40"
              cy="52"
              rx="7"
              ry="4"
              fill="#A7F3D0"
              opacity="0.55"
              transform="rotate(-20 40 52)"
            />
            <path
              d="M24 55 Q50 48 76 55 L74 61 Q50 54 26 61 Z"
              fill="#FF6B9D"
              stroke="#C73E6E"
              strokeWidth="1.2"
            />
            <circle cx="50" cy="54" r="3" fill="#FFD166" />
            {smile ? (
              <g>
                <path
                  d="M34 67 Q39 62 44 67"
                  stroke="#15112B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M56 67 Q61 62 66 67"
                  stroke="#15112B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <ellipse
                  cx="32"
                  cy="72"
                  rx="5"
                  ry="2.8"
                  fill="#FF6B9D"
                  opacity="0.8"
                />
                <ellipse
                  cx="68"
                  cy="72"
                  rx="5"
                  ry="2.8"
                  fill="#FF6B9D"
                  opacity="0.8"
                />
                <path
                  d="M43 72 Q50 82 57 72 Z"
                  fill="#FF6B9D"
                  stroke="#15112B"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </g>
            ) : (
              <g>
                <circle
                  className="mascot-eye"
                  cx="39"
                  cy="67"
                  r="3.6"
                  fill="#15112B"
                />
                <circle cx="40.2" cy="65.8" r="1.2" fill="#FFFFFF" />
                <circle
                  className="mascot-eye"
                  cx="61"
                  cy="67"
                  r="3.6"
                  fill="#15112B"
                />
                <circle cx="62.2" cy="65.8" r="1.2" fill="#FFFFFF" />
                <ellipse
                  cx="32"
                  cy="72"
                  rx="4.5"
                  ry="2.5"
                  fill="#FF6B9D"
                  opacity="0.65"
                />
                <ellipse
                  cx="68"
                  cy="72"
                  rx="4.5"
                  ry="2.5"
                  fill="#FF6B9D"
                  opacity="0.65"
                />
                <path
                  d="M44 73 Q50 79 56 73"
                  stroke="#15112B"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            )}
            {lifting && (
              <g transform="translate(76, 62) rotate(-25)">
                <rect
                  x="-12"
                  y="-2"
                  width="24"
                  height="4"
                  rx="2"
                  fill="#E2E8F0"
                />
                <rect
                  x="-14"
                  y="-7"
                  width="5"
                  height="14"
                  rx="2"
                  fill="#FFD166"
                />
                <rect
                  x="9"
                  y="-7"
                  width="5"
                  height="14"
                  rx="2"
                  fill="#FFD166"
                />
              </g>
            )}
          </svg>
        </span>
        {children}
      </button>
    </>
  );
}
