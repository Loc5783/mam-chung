import { useEffect, useRef, useState } from "react";
import { isCalm } from "../../lib/motion";

/** 36 twinkling stars behind everything; they drift a little against the mouse. */
export function Starfield() {
  const layer = useRef<HTMLDivElement>(null);
  const [stars] = useState(() =>
    Array.from({ length: 36 }, () => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: 2 + Math.random() * 3.5,
      duration: 2.4 + Math.random() * 3.5,
      delay: Math.random() * 3,
    })),
  );
  useEffect(() => {
    let frame = 0;
    const drift = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const style = layer.current?.style;
        if (!style) return;
        if (isCalm()) return style.removeProperty("transform");
        const x = (event.clientX / window.innerWidth - 0.5) * 18;
        const y = (event.clientY / window.innerHeight - 0.5) * 18;
        style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
      });
    };
    window.addEventListener("pointermove", drift, { passive: true });
    return () => {
      window.removeEventListener("pointermove", drift);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={layer} className="starfield" aria-hidden="true">
      {stars.map((star, i) => (
        <i
          key={i}
          style={{
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: star.size,
            height: star.size,
            animationDuration: `${star.duration}s`,
            animationDelay: `${star.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
