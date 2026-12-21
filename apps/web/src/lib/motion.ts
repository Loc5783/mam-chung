import { useEffect, useLayoutEffect, useRef, useState } from "react";
/** True when the person asked for less motion, or motion cannot be shown. */
export const isCalm = () =>
  typeof window.matchMedia !== "function" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, isCalm() ? 0 : ms));
/** Runs from the last shown number to the new one. */
export function useCountUp(value: number, duration = 900) {
  const [shown, setShown] = useState(() => (isCalm() ? value : 0));
  const current = useRef(shown);
  useEffect(() => {
    const from = current.current;
    const show = (next: number) => {
      current.current = next;
      setShown(next);
    };
    if (from === value) return;
    if (isCalm()) return show(value);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, Math.max(0, (now - start) / duration));
      show(
        part === 1
          ? value
          : Math.round(from + (value - from) * (1 - (1 - part) ** 4)),
      );
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
}
/** Turns true once the element scrolls into view, so motion is not missed. */
export function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(
    () => isCalm() || typeof IntersectionObserver !== "function",
  );
  useEffect(() => {
    if (seen || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { threshold: 0.25 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}
/**
 * Publishes where the selected item sits as --x, --y, --w and --h, so one
 * highlight can slide between items instead of jumping.
 */
export function useIndicator<T extends HTMLElement>(selected: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const place = () => {
      const item = box.querySelector<HTMLElement>(selected);
      const size = {
        "--x": item?.offsetLeft ?? 0,
        "--y": item?.offsetTop ?? 0,
        "--w": item?.offsetWidth ?? 0,
        "--h": item?.offsetHeight ?? 0,
      };
      for (const [name, px] of Object.entries(size))
        box.style.setProperty(name, `${px}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    for (const child of box.children) observer.observe(child);
    return () => observer.disconnect();
  });
  return ref;
}
