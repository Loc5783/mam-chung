import { useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../../features/auth/store";
import { Pause } from "lucide-react";
import { IconButton } from "../ui";
import { useUiStore } from "../../app/store";
import { play } from "../../lib/fun";
import {
  changeTimer,
  elapsed,
  readTimer,
  useTimerSaving,
  useTimer,
  type Running,
} from "../../features/todos/timer";
import { FlipDigits } from "./FlipDigits";

function formatClock(formatter: Intl.DateTimeFormat, date: Date) {
  const parts = formatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";
  const hour = part("hour");
  return `${hour === "24" ? "00" : hour}:${part("minute")}:${part("second")}`;
}

function useSecond(origin = 0) {
  const [second, setSecond] = useState(() =>
    Math.floor((Date.now() - origin) / 1000),
  );

  useEffect(() => {
    let timer = 0;
    const sync = () => {
      window.clearTimeout(timer);
      const now = Date.now() - origin;
      setSecond(Math.floor(now / 1000));
      if (document.visibilityState !== "hidden") {
        timer = window.setTimeout(sync, 1000 - (now % 1000));
      }
    };
    const onWake = () => {
      if (document.visibilityState === "hidden") {
        window.clearTimeout(timer);
      } else {
        sync();
      }
    };
    sync();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [origin]);

  return origin + second * 1000;
}
function TaskTimer({ timer }: { timer: Running }) {
  const now = useSecond(timer.startedAt);
  const userId = useAuthStore((s) => s.user!.id);
  const saving = useTimerSaving();
  const target = timer.estimateMinutes ? timer.estimateMinutes * 60 : null;
  const total = timer.before + elapsed(timer, now);
  const seconds = target === null ? total : Math.abs(target - total);
  const display = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  useEffect(() => {
    if (!target || target - timer.before > 43200) return;
    const delay = timer.startedAt + (target - timer.before) * 1000 - Date.now();
    if (delay <= 0) return;
    const alarmKey = "mam-chung-alarm:" + userId;
    const notify = () => {
      const current = readTimer(userId);
      if (
        current?.startedAt !== timer.startedAt ||
        current.todoId !== timer.todoId
      )
        return;
      const session = [timer.todoId, timer.startedAt, target].join(":");
      if (localStorage.getItem(alarmKey) === session) return;
      localStorage.setItem(alarmKey, session);
      play("cheer");
      useUiStore.getState().notify("⏰ Hết giờ: " + current.title);
    };
    const alarm = window.setTimeout(() => {
      if (navigator.locks) void navigator.locks.request(alarmKey, notify);
      else notify();
    }, delay);
    return () => window.clearTimeout(alarm);
  }, [target, timer, userId]);
  return (
    <div className="task-timer">
      <span className="timer-info">
        <span title={timer.title}>{timer.title}</span>
        {target !== null && total > target && <small>Quá giờ</small>}
      </span>
      <span role="timer" aria-label={display}>
        <FlipDigits value={display} />
      </span>
      <IconButton
        disabled={saving}
        label={"Dừng: " + timer.title}
        onClick={() => void changeTimer(userId, timer)}
      >
        <Pause size={18} />
      </IconButton>
    </div>
  );
}

export function FlipClock() {
  const timer = useTimer();
  const timeZone = useAuthStore((s) => s.user?.timezone ?? "Asia/Ho_Chi_Minh");
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
    [timeZone],
  );
  const now = useSecond();
  const value = formatClock(formatter, new Date(now));
  return (
    <div className="flip-clock">
      {timer && <TaskTimer key={timer.startedAt} timer={timer} />}
      <div
        className="wall-clock"
        role="img"
        aria-label={`Bây giờ là ${value.slice(0, 5)}`}
      >
        <FlipDigits value={value} />
      </div>
    </div>
  );
}
