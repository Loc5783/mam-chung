import { useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../../features/auth/store";
import { FlipDigits } from "./FlipDigits";

function formatClock(formatter: Intl.DateTimeFormat, date: Date) {
  const parts = formatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";
  const hour = part("hour");
  return `${hour === "24" ? "00" : hour}:${part("minute")}:${part("second")}`;
}

export function FlipClock() {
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
  const [second, setSecond] = useState(() =>
    Math.floor(new Date().getTime() / 1000),
  );

  useEffect(() => {
    let timer = 0;
    const sync = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setSecond(Math.floor(now.getTime() / 1000));
      if (document.visibilityState !== "hidden") {
        timer = window.setTimeout(sync, 1000 - (now.getTime() % 1000));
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
  }, []);

  const value = formatClock(formatter, new Date(second * 1000));
  return (
    <div
      className="flip-clock"
      role="img"
      aria-label={`Bây giờ là ${value.slice(0, 5)}`}
    >
      <FlipDigits value={value} />
    </div>
  );
}
