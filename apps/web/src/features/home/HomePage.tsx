import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dumbbell, Plus, Volume2, VolumeX } from "lucide-react";
import { Link } from "react-router-dom";
import { useUiStore } from "../../app/store";
import {
  Card,
  EmptyState,
  IconButton,
  Loaded,
  PageHeader,
} from "../../components/ui";
import { formatDay, relativeDay, todayIn, useToday } from "../../lib/day";
import { formatMoney } from "../../lib/format";
import { burstAt, play, useSound } from "../../lib/fun";
import { getData, Page, useKey } from "../../lib/query";
import { useAuthStore } from "../auth/store";
import { useLedgerSummary } from "../ledger/api";
import { TodoAdd } from "../todos/TodoAdd";
import { TodoList } from "../todos/TodoList";
import { Todo, TodoStatsData, TodoSummary } from "../todos/types";
import { useTrainingSummary } from "../training/api";
import { cheerLine, streakDays } from "./cheer";
import { Helper } from "./Helper";
import { Mascot } from "./Mascot";
import { Rings } from "./Rings";
/** How many tasks were finished today, once known. */
function useDoneToday(today: string) {
  const key = useKey("todos");
  const timezone = useAuthStore((s) => s.user!.timezone);
  const done = useQuery({
    queryKey: key("done-today", today),
    queryFn: () => getData<Page<Todo>>("/todos", { view: "done", page: 1 }),
  });
  return done.data?.items.filter(
    (t) =>
      t.completedAt && todayIn(timezone, new Date(t.completedAt)) === today,
  ).length;
}
/** Days in a row with a finished task, from the same stats as the to-do chart. */
function useStreak(today: string) {
  const key = useKey("todos");
  const stats = useQuery({
    queryKey: key("stats", "90"),
    queryFn: () => getData<TodoStatsData>("/todos/stats", { days: "90" }),
  });
  return stats.data ? streakDays(stats.data.days, today) : 0;
}
/** The last workout's exercises: three, then a button for the rest. */
function ExerciseTags({ names }: { names: string[] }) {
  const [open, setOpen] = useState(false);
  if (!names.length) return null;
  return (
    <div className="exercise-tags">
      {(open ? names : names.slice(0, 3)).map((name, i) => (
        <span key={i}>{name}</span>
      ))}
      {names.length > 3 && (
        <button
          type="button"
          onClick={() => {
            play("click");
            setOpen(!open);
          }}
        >
          {open ? "Thu gọn" : `+${names.length - 3} bài`}
        </button>
      )}
    </div>
  );
}
export default function HomePage() {
  const today = useToday();
  const key = useKey("todos");
  const ledger = useLedgerSummary(today.slice(0, 7));
  const training = useTrainingSummary();
  const todos = useQuery({
    queryKey: key("summary"),
    queryFn: () => getData<TodoSummary>("/todos/summary"),
  });
  const done = useDoneToday(today);
  const streak = useStreak(today);
  const notify = useUiStore((s) => s.notify);
  const [sound, setSound] = useSound();
  const [helper, setHelper] = useState(false);
  const last = training.data?.last;
  const left = todos.data ? todos.data.today + todos.data.overdue : 0;
  const finished = done ?? 0;
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString("vi-VN", {
    weekday: "long",
    timeZone: "UTC",
  });
  return (
    <div className="page">
      <PageHeader
        title="Tổng quan"
        subtitle={
          // Empty until all three are known, so the line never changes twice.
          todos.data && done !== undefined && training.data
            ? cheerLine({ left, done, trainedToday: last?.date === today })
            : ""
        }
      >
        {streak > 0 && (
          <button
            type="button"
            className="streak"
            onClick={(event) => {
              play("star");
              burstAt(event.currentTarget, 18, [
                "#F59E0B",
                "#FFD166",
                "#FB923C",
                "#FFFFFF",
              ]);
              notify(`🔥 Chuỗi ${streak} ngày chăm chỉ liên tiếp! Quá đỉnh!`);
            }}
          >
            🔥 {streak} ngày chăm chỉ
          </button>
        )}
        <span className="date-chip">{formatDay(today)}</span>
        <IconButton
          className="icon-button speaker"
          label={sound ? "Tắt âm thanh" : "Bật âm thanh"}
          onClick={() => setSound(!sound)}
        >
          {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </IconButton>
      </PageHeader>
      <section className="hero">
        <Loaded query={ledger}>
          {({ expense, income }) => (
            <Loaded query={training}>
              {({ sessionsThisWeek }) => (
                <Loaded query={todos}>
                  {(tasks) => (
                    <Rings
                      rings={[
                        {
                          section: "finance",
                          to: "/finance",
                          label: "Đã chi tháng này",
                          value: expense,
                          format: formatMoney,
                          detail: income
                            ? `Đã thu ${formatMoney(income)}`
                            : "Chưa ghi khoản thu nào",
                          part: expense
                            ? Math.min(1, expense / (income || expense))
                            : 0,
                        },
                        {
                          section: "fitness",
                          to: "/fitness",
                          label: "Tập luyện tuần này",
                          value: sessionsThisWeek,
                          format: (n) => `${n} buổi`,
                          detail: last
                            ? `Gần nhất: ${relativeDay(last.date, today)}`
                            : "Chưa ghi buổi nào",
                          part: Math.min(1, sessionsThisWeek / 7),
                          // A run logged before running left the web has no exercises.
                          extra: (
                            <ExerciseTags
                              names={
                                last?.kind === "strength"
                                  ? last.exercises.map((e) => e.name)
                                  : []
                              }
                            />
                          ),
                        },
                        {
                          section: "tasks",
                          to: "/tasks",
                          label: "Việc còn lại hôm nay",
                          value: left,
                          format: (n) => `${n} việc`,
                          detail:
                            `Hôm nay đã xong ${finished} việc` +
                            (tasks.overdue
                              ? `, còn ${tasks.overdue} việc quá hạn`
                              : ""),
                          part: finished ? finished / (finished + left) : 0,
                        },
                      ]}
                    >
                      <Mascot
                        happy={finished > 0}
                        bloom={left === 0 && finished > 0}
                        lifting={last?.date === today}
                        expanded={helper}
                        onTap={() => setHelper(true)}
                      >
                        <span className="mascot-date">
                          <small>{weekday}</small>
                          <b>{Number(today.slice(8))}</b>
                        </span>
                      </Mascot>
                    </Rings>
                  )}
                </Loaded>
              )}
            </Loaded>
          )}
        </Loaded>
        {helper && <Helper onClose={() => setHelper(false)} />}
        <div className="quick">
          <Link
            className="button button-primary"
            data-section="finance"
            to="/finance?add=1"
          >
            <Plus size={18} /> Ghi khoản mới
          </Link>
          <Link
            className="button button-primary"
            data-section="fitness"
            to="/fitness?add=workout"
          >
            <Dumbbell size={18} /> Ghi tập tạ
          </Link>
        </div>
      </section>
      <Card data-section="tasks">
        <div className="card-header">
          <h2>Việc cần làm</h2>
          <Link className="text-link" to="/tasks">
            Xem tất cả
          </Link>
        </div>
        <TodoAdd defaultDeadline={today} />
        <Loaded query={todos}>
          {(data) =>
            data.items.length ? (
              <TodoList items={data.items} />
            ) : (
              <EmptyState>Hôm nay không còn việc nào.</EmptyState>
            )
          }
        </Loaded>
      </Card>
    </div>
  );
}
