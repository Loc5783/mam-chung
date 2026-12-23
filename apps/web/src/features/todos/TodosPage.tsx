import { useState } from "react";
import {
  Card,
  EmptyState,
  Loaded,
  MoreButton,
  PageHeader,
  Tabs,
} from "../../components/ui";
import { useToday } from "../../lib/day";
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
function TodoPages({ view }: { view: TodoView }) {
  const key = useKey("todos");
  const todos = usePages<Todo>(key("list", view), "/todos", { view });
  return (
    <Card>
      <Loaded query={todos}>
        {(data) => {
          const items = data.pages.flatMap((p) => p.items);
          return items.length ? (
            <>
              <TodoList key={view} items={items} sortable={view === "today"} />
              <MoreButton query={todos} />
            </>
          ) : (
            <EmptyState>{empty[view]}</EmptyState>
          );
        }}
      </Loaded>
    </Card>
  );
}
export default function TodosPage() {
  const today = useToday();
  const [view, setView] = useState<(typeof views)[number][0]>("today");
  return (
    <div className="page">
      <PageHeader
        title="Việc cần làm"
        subtitle="Tất cả việc cần làm của bạn ✅"
      />
      {/* Remounted per view so a task added under "Hôm nay" is due today. */}
      <TodoAdd key={view} defaultDeadline={view === "today" ? today : ""} />
      <Tabs label="Lọc việc" items={views} value={view} onChange={setView} />
      {view === "stats" ? <TodoStats /> : <TodoPages view={view} />}
    </div>
  );
}
