import { useQuery } from "@tanstack/react-query";
import { Dumbbell, Footprints, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, EmptyState, Loaded, PageHeader } from "../../components/ui";
import { formatDay, relativeDay, todayIn, useToday } from "../../lib/day";
import { formatMoney } from "../../lib/format";
import { getData, Page, useKey } from "../../lib/query";
import { useAuthStore } from "../auth/store";
import { useLedgerSummary } from "../ledger/api";
import { TodoAdd } from "../todos/TodoAdd";
import { TodoList } from "../todos/TodoList";
import { Todo, TodoSummary } from "../todos/types";
import { activityTitle, useTrainingSummary } from "../training/api";
import { Rings } from "./Rings";
/** How many tasks were finished today, for the innermost ring. */
function useDoneToday(today: string) {
  const key = useKey("todos");
  const timezone = useAuthStore((s) => s.user!.timezone);
  const done = useQuery({
    queryKey: key("done-today", today),
    queryFn: () => getData<Page<Todo>>("/todos", { view: "done", page: 1 }),
  });
  return (done.data?.items ?? []).filter(
    (t) =>
      t.completedAt && todayIn(timezone, new Date(t.completedAt)) === today,
  ).length;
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
  const last = training.data?.last;
  return (
    <div className="page">
      <PageHeader title="Tổng quan">
        <span className="muted">{formatDay(today)}</span>
      </PageHeader>
      <section className="hero">
        <Loaded query={ledger}>
          {({ expense, income }) => (
            <Loaded query={training}>
              {({ sessionsThisWeek }) => (
                <Loaded query={todos}>
                  {(tasks) => {
                    const left = tasks.today + tasks.overdue;
                    return (
                      <Rings
                        today={today}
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
                              ? `Gần nhất: ${relativeDay(last.date, today)}, ${activityTitle(last)}`
                              : "Chưa ghi buổi nào",
                            part: Math.min(1, sessionsThisWeek / 7),
                          },
                          {
                            section: "tasks",
                            to: "/tasks",
                            label: "Việc còn lại hôm nay",
                            value: left,
                            format: (n) => `${n} việc`,
                            detail:
                              `Hôm nay đã xong ${done} việc` +
                              (tasks.overdue
                                ? `, còn ${tasks.overdue} việc quá hạn`
                                : ""),
                            part: done ? done / (done + left) : 0,
                          },
                        ]}
                      />
                    );
                  }}
                </Loaded>
              )}
            </Loaded>
          )}
        </Loaded>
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
          <Link
            className="button button-outline"
            data-section="fitness"
            to="/fitness?add=run"
          >
            <Footprints size={18} /> Ghi chạy bộ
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
