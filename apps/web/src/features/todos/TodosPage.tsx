import { useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  Card,
  EmptyState,
  Loaded,
  MoreButton,
  PageHeader,
  Tabs,
} from "../../components/ui";
import { shortDay, useToday, weekday } from "../../lib/day";
import { useKey, usePages } from "../../lib/query";
import { TodoAdd } from "./TodoAdd";
import { TodoList } from "./TodoList";
import { TodoStats } from "./TodoStats";
import { Todo, TodoView } from "./types";
const views = [
  ["stats", "Biểu đồ"],
  ["today", "Hôm nay"],
  ["open", "Tất cả"],
  ["expired", "Hết hạn"],
  ["done", "Đã xong"],
] as const;
const empty: Record<TodoView, string> = {
  today: "Hôm nay không còn việc nào.",
  open: "Không còn việc nào chưa xong.",
  expired: "Không có việc nào hết hạn.",
  done: "Chưa có việc nào đã xong.",
};
/** Missed tasks, one box a day. They arrive sorted by deadline. */
function ExpiredDays({ items }: { items: Todo[] }) {
  const days = [...new Set(items.map((item) => item.deadline!))];
  return days.map((day) => {
    const rows = items.filter((item) => item.deadline === day);
    return (
      <details key={day} className="week" open>
        <summary>
          <ChevronRight size={18} aria-hidden="true" />
          <span className="week-title">
            {weekday(day)} · {shortDay(day)}
          </span>
          <span className="muted">{rows.length} việc</span>
        </summary>
        <TodoList items={rows} all={items} />
      </details>
    );
  });
}
function TodoPages({ view }: { view: TodoView }) {
  const key = useKey("todos");
  const todos = usePages<Todo>(key("list", view), "/todos", { view });
  const list = (
    <Loaded query={todos}>
      {(data) => {
        const items = data.pages.flatMap((p) => p.items);
        return items.length ? (
          <>
            {view === "expired" ? (
              <ExpiredDays items={items} />
            ) : (
              <TodoList key={view} items={items} sortable={view === "today"} />
            )}
            <MoreButton query={todos} />
          </>
        ) : (
          <EmptyState>{empty[view]}</EmptyState>
        );
      }}
    </Loaded>
  );
  // Each missed day is a box of its own, so those need no card around them.
  return view === "expired" && todos.data?.pages[0].items.length ? (
    <div className="weeks">{list}</div>
  ) : (
    <Card>{list}</Card>
  );
}
export default function TodosPage() {
  const today = useToday();
  const [view, setView] = useState<(typeof views)[number][0]>("stats");
  return (
    <div className="page">
      <PageHeader
        title="Việc cần làm"
        subtitle="Tất cả việc cần làm của bạn ✅"
      />
      {/* Remounted per view, so a task added under the charts or "Hôm nay" is due today. */}
      <TodoAdd
        key={view}
        defaultDeadline={view === "stats" || view === "today" ? today : ""}
      />
      <Tabs label="Lọc việc" items={views} value={view} onChange={setView} />
      {view === "stats" ? <TodoStats /> : <TodoPages view={view} />}
    </div>
  );
}
