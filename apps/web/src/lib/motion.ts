import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
const motionKey = "mam-chung-motion";
/** The web's own motion switch in Cài đặt: on unless turned off there. */
export const motionOn = () => localStorage.getItem(motionKey) !== "off";
/** Marks the page with the switch, so the CSS motion stops with it. */
export function applyMotion() {
  document.documentElement.dataset.motion = motionOn() ? "on" : "off";
}
export function setMotion(on: boolean) {
  if (on) localStorage.removeItem(motionKey);
  else localStorage.setItem(motionKey, "off");
  applyMotion();
}
/**
 * True when motion is switched off, or cannot be shown. The system's reduced
 * motion setting is not read: the switch decides, so motion shows even when
 * Windows has its own animations turned off.
 */
export const isCalm = () =>
  typeof window.matchMedia !== "function" || !motionOn();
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
/* A new page: each item slides in from the left, one after another. */
const stepMs = 60;
/** Only the first items wait their turn; the rest start together. */
const staggered = 10;
const slideMs = 600;
const fadeMs = 400;
const exitMs = 150;
const easing = "cubic-bezier(0.2, 0.9, 0.2, 1)";
/** Holders that never move themselves: their children come in one by one. */
const wrappers =
  ".page, .page-header, .actions, .rows, .stats, .quick, .columns, .weeks, .ledger-top";
/** Boxes that fade in, then let their children come in one by one. */
const boxes = ".card, .hero, .week[open]";
const canAnimate = () =>
  !isCalm() && typeof Element.prototype.animate === "function";
function play(el: Element, kind: "slide" | "fade", delay: number) {
  el.animate(
    kind === "slide"
      ? [
          { opacity: 0, translate: "-32px 0" },
          { opacity: 1, translate: "0 0" },
        ]
      : [{ opacity: 0 }, { opacity: 1 }],
    {
      duration: kind === "slide" ? slideMs : fadeMs,
      delay,
      easing,
      fill: "backwards",
    },
  );
}
/** Slides the elements in one after another, as on a new page. */
export function slideIn(elements: Iterable<Element>) {
  if (!canAnimate()) return;
  let turn = 0;
  for (const el of elements)
    play(el, "slide", Math.min(turn++, staggered) * stepMs);
}
/**
 * Watches the element (the page area) and brings in whatever is added to it:
 * a new page, a new tab, content that finished loading. Something added inside
 * an item that is already shown, such as a chart tooltip, is left alone.
 */
export function useEntrance<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    let start = -Infinity;
    let turn = 0;
    const holds = (el: Element) => el.matches(wrappers) || el.matches(boxes);
    const reachable = (el: Element) => {
      for (let up = el.parentElement; up && up !== root; up = up.parentElement)
        if (!holds(up)) return false;
      return root.contains(el);
    };
    const enter = (added: Iterable<Element>) => {
      if (!canAnimate()) return;
      const now = performance.now();
      // New content carries on the turns while they are still ahead of the
      // clock. Once they have all started, it takes turns of its own, so a
      // page that loads late still comes in one item after another.
      if (Math.min(turn, staggered) * stepMs <= now - start) {
        start = now;
        turn = 0;
      }
      const found = new Map<Element, "slide" | "fade">();
      const visit = (el: Element) => {
        if (found.has(el)) return;
        if (el.matches(wrappers)) {
          for (const child of el.children) visit(child);
        } else if (el.matches(boxes)) {
          found.set(el, "fade");
          for (const child of el.children) visit(child);
        } else found.set(el, "slide");
      };
      for (const el of added) visit(el);
      // In page order, whatever order the elements were added in.
      const order = [...found].sort(([a], [b]) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
      );
      for (const [el, kind] of order)
        play(
          el,
          kind,
          Math.max(0, Math.min(turn++, staggered) * stepMs - (now - start)),
        );
    };
    enter(root.children);
    const observer = new MutationObserver((records) => {
      const removed = new Set(
        records.flatMap((record) => Array.from(record.removedNodes)),
      );
      const added: Element[] = [];
      for (const record of records)
        for (const node of record.addedNodes)
          if (node instanceof Element && !removed.has(node) && reachable(node))
            added.push(node);
      if (added.length) enter(added);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return ref;
}
let leaving: ReturnType<typeof setTimeout> | undefined;
/**
 * Fades the open page (or the open tab's content) out, then makes the change,
 * so the new content comes in after the old has gone. The fade is in the CSS
 * for main[data-leaving].
 */
export function leave(update: () => void, scope: "page" | "tab" = "page") {
  const main = document.querySelector<HTMLElement>("main");
  if (isCalm() || !main) return update();
  clearTimeout(leaving);
  main.dataset.leaving = scope;
  leaving = setTimeout(() => {
    flushSync(update);
    delete main.dataset.leaving;
  }, exitMs);
}
