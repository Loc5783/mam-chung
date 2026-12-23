import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GripVertical, Play, Pause, Repeat, Star } from "lucide-react";
import {
  Button,
  ErrorText,
  FormActions,
  IconButton,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { useAuthStore } from "../auth/store";
import {
  useTimerSaving,
  useTimer,
  changeTimer,
  updateTimer,
  readTimer,
} from "./timer";
import { apiClient } from "../../lib/apiClient";
import { burstAt, celebrate, play } from "../../lib/fun";
import { relativeDay, useToday } from "../../lib/day";
import { pause } from "../../lib/motion";
import { useSave } from "../../lib/query";
import { RecurrenceSelect, todoData } from "./TodoAdd";
import { Recurrence, Todo } from "./types";
const recurrenceText: Record<Recurrence, string> = {
  none: "",
  daily: "Lặp hằng ngày",
  weekly: "Lặp hằng tuần",
  monthly: "Lặp hằng tháng",
};
function TodoForm({ todo, onClose }: { todo: Todo; onClose: () => void }) {
  const userId = useAuthStore((s) => s.user!.id);
  const [estimate, setEstimate] = useState(
    todo.estimateMinutes?.toString() ?? "",
  );
  const minutes = estimate ? Number(estimate) : null;
  const [title, setTitle] = useState(todo.title);
  const [deadline, setDeadline] = useState(todo.deadline ?? "");
  const [important, setImportant] = useState(todo.important);
  const [recurrence, setRecurrence] = useState(todo.recurrence);
  const { revision } = todo;
  const save = useSave(
    () =>
      apiClient.patch(`/todos/${todo.id}`, {
        title: title.trim(),
        ...(minutes === todo.estimateMinutes
          ? {}
          : { estimateMinutes: minutes }),
        deadline: deadline || null,
        important,
        recurrence: deadline ? recurrence : "none",
        revision,
      }),
    {
      refresh: todoData,
      message: "Đã lưu.",
      onDone: () => {
        updateTimer(userId, {
          ...todo,
          title: title.trim(),
          estimateMinutes: minutes,
        });
        onClose();
      },
    },
  );
  const remove = useSave(
    () => apiClient.delete(`/todos/${todo.id}`, { data: { revision } }),
    {
      refresh: todoData,
      message: "Đã xóa việc.",
      onDone: () => {
        updateTimer(userId, todo, true);
        onClose();
      },
    },
  );
  const busy = save.isPending || remove.isPending;
  return (
    <Modal title="Sửa việc" onClose={onClose} busy={busy}>
      <form
        className="form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (title.trim()) save.mutate();
        }}
      >
        <label>
          Tên việc
          <input
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="form-row">
          <label>
            Hạn
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </label>
          {deadline && (
            <label>
              Lặp lại
              <RecurrenceSelect value={recurrence} onChange={setRecurrence} />
            </label>
          )}
        </div>
        <label>
          Thời gian dự kiến (phút)
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            value={estimate}
            onChange={(e) => setEstimate(e.target.value)}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={important}
            onChange={(e) => setImportant(e.target.checked)}
          />
          Quan trọng
        </label>
        <ErrorText error={save.error ?? remove.error} />
        <div className="card-header">
          <Button
            variant="ghost"
            className="danger-text"
            disabled={busy}
            onClick={() => remove.mutate()}
          >
            Xóa việc
          </Button>
          <FormActions busy={busy} onCancel={onClose} />
        </div>
      </form>
    </Modal>
  );
}
function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours
    ? hours + " giờ" + (minutes % 60 ? " " + (minutes % 60) + " phút" : "")
    : minutes + " phút";
}
type Drag = {
  from: number;
  start: number;
  clientY: number;
  startScroll: number;
  scroll: number;
  boxes: DOMRect[];
  pointer: number;
  ids: string;
};

function dropIndex(drag: Drag, y: number) {
  const index = drag.boxes.findIndex((row) => y < row.bottom);
  return index < 0 ? drag.boxes.length - 1 : index;
}
function displacement(drag: Drag, index: number) {
  const { from, boxes } = drag;
  const offset = drag.clientY - drag.start + drag.scroll - drag.startScroll;
  const to = dropIndex(drag, drag.start + offset);
  if (index === from) return offset;
  if (index > from && index <= to) return -boxes[from].height;
  if (index < from && index >= to) return boxes[from].height;
  return 0;
}

export function TodoList({
  items,
  all = items,
  sortable,
}: {
  items: Todo[];
  /** The whole list when `items` is one part of it. */
  all?: Todo[];
  sortable?: boolean;
}) {
  const userId = useAuthStore((s) => s.user!.id);
  const timer = useTimer();
  const client = useQueryClient();
  const order = useMutation({
    mutationFn: (ids: string[]) => apiClient.put("/todos/order", { ids }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["todos"] }),
  });
  const [drag, setDrag] = useState<Drag | null>(null);
  const ids = items.map((item) => item.id);
  const signature = ids.join(",");
  const active = drag?.ids === signature ? drag : null;
  const dragging = !!active;
  useEffect(() => {
    if (!dragging) return;
    const onScroll = () => {
      const scroll = window.scrollY;
      setDrag((current) => (current ? { ...current, scroll } : null));
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [dragging]);
  const pending = order.isPending ? order.variables : undefined;
  const ranks = new Map(pending?.map((id, index) => [id, index]));
  const rows = pending
    ? [...items].sort(
        (a, b) =>
          (ranks.get(a.id) ?? ranks.size) - (ranks.get(b.id) ?? ranks.size),
      )
    : items;
  function move(from: number, to: number) {
    if (busy || from === to || to < 0 || to >= ids.length || to >= 200) return;
    const next = ids.slice(0, 200);
    next.splice(to, 0, ...next.splice(from, 1));
    order.mutate(next);
  }

  const today = useToday();
  const [editing, setEditing] = useState<Todo | null>(null);
  const toggle = useSave(
    // The row finishes its tick before the refreshed list takes it away.
    (todo: Todo) =>
      Promise.all([
        apiClient.post(
          `/todos/${todo.id}/${todo.done ? "reopen" : "complete"}`,
          { revision: todo.revision },
        ),
        pause(todo.done ? 0 : 750),
      ]),
    { refresh: todoData },
  );
  const star = useSave(
    (todo: Todo) =>
      apiClient.patch(`/todos/${todo.id}`, {
        important: !todo.important,
        revision: todo.revision,
      }),
    { refresh: todoData },
  );
  const busy =
    useTimerSaving() || order.isPending || toggle.isPending || star.isPending;
  const [finishing, setFinishing] = useState("");
  const [spinning, setSpinning] = useState("");
  return (
    <>
      <ErrorText error={order.error ?? toggle.error ?? star.error} />
      <ul className={active ? "rows todo-sorting" : "rows"}>
        {rows.map((todo, index) => (
          <li
            key={todo.id}
            className={
              active?.from === index
                ? "todo-dragging"
                : finishing === todo.id
                  ? "finishing"
                  : ""
            }
            style={
              active
                ? { transform: `translateY(${displacement(active, index)}px)` }
                : undefined
            }
          >
            {sortable && index < 200 && (
              <button
                type="button"
                className="todo-grip"
                aria-label={`Đổi thứ tự: ${todo.title}`}
                aria-disabled={busy}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                    return;
                  event.preventDefault();
                  if (!active)
                    move(index, index + (event.key === "ArrowUp" ? -1 : 1));
                }}
                onPointerDown={(event) => {
                  if (busy || !event.isPrimary || event.button !== 0) return;
                  const handle = event.currentTarget;
                  handle.setPointerCapture(event.pointerId);
                  const boxes = Array.from(
                    handle.closest("ul")!.children,
                    (el) => el.getBoundingClientRect(),
                  ).slice(0, 200);
                  setDrag({
                    from: index,
                    start: event.clientY,
                    clientY: event.clientY,
                    startScroll: window.scrollY,
                    scroll: window.scrollY,
                    boxes,
                    pointer: event.pointerId,
                    ids: signature,
                  });
                }}
                onPointerMove={(event) => {
                  if (!active || event.pointerId !== active.pointer) return;
                  setDrag({
                    ...active,
                    clientY: event.clientY,
                    scroll: window.scrollY,
                  });
                }}
                onPointerUp={(event) => {
                  if (active && event.pointerId === active.pointer) {
                    setDrag(null);
                    move(
                      active.from,
                      dropIndex(
                        active,
                        event.clientY + window.scrollY - active.startScroll,
                      ),
                    );
                  }
                }}
                onLostPointerCapture={() => setDrag(null)}
                onPointerCancel={() => setDrag(null)}
              >
                <GripVertical size={18} aria-hidden="true" />
              </button>
            )}
            <input
              type="checkbox"
              aria-label={`Xong: ${todo.title}`}
              checked={todo.done || finishing === todo.id}
              disabled={busy}
              onChange={async (event) => {
                const checkbox = event.currentTarget;
                const running = readTimer(userId);
                if (!todo.done) setFinishing(todo.id);
                if (
                  !todo.done &&
                  running?.todoId === todo.id &&
                  !(await changeTimer(userId, running))
                ) {
                  setFinishing("");
                  return;
                }
                if (todo.done) play("uncheck");
                else {
                  burstAt(checkbox, 22);
                  // The last task left in the list gets the cheer instead.
                  if (all.some((other) => other.id !== todo.id && !other.done))
                    play("pop");
                  else celebrate();
                }
                toggle.mutate(todo, { onError: () => setFinishing("") });
              }}
            />
            <button
              type="button"
              className="row-main"
              onClick={() => setEditing(todo)}
            >
              <span
                className={
                  todo.done ? "done-text" : todo.overdue ? "missed-text" : ""
                }
              >
                {todo.title}
              </span>
              {todo.deadline && (
                <span className="muted">
                  <span className={todo.overdue ? "overdue" : ""}>
                    {todo.overdue && "Hết hạn · "}
                    {relativeDay(todo.deadline, today)}
                  </span>
                  {todo.recurrence !== "none" && (
                    <>
                      {" "}
                      <Repeat
                        size={13}
                        role="img"
                        aria-label={recurrenceText[todo.recurrence]}
                      />
                    </>
                  )}
                </span>
              )}
              {(todo.timeSpentSeconds > 0 || todo.estimateMinutes !== null) && (
                <span className="muted">
                  Đã làm{" "}
                  {todo.timeSpentSeconds > 0 && todo.timeSpentSeconds < 60
                    ? todo.timeSpentSeconds + " giây"
                    : duration(Math.floor(todo.timeSpentSeconds / 60))}
                  {todo.estimateMinutes
                    ? " / " + duration(todo.estimateMinutes)
                    : ""}
                </span>
              )}
            </button>
            {!todo.done && (
              <IconButton
                disabled={busy}
                label={
                  (timer?.todoId === todo.id ? "Dừng: " : "Bấm giờ: ") +
                  todo.title
                }
                onClick={() =>
                  void changeTimer(
                    userId,
                    timer,
                    timer?.todoId === todo.id ? undefined : todo,
                  )
                }
              >
                {timer?.todoId === todo.id ? (
                  <Pause size={18} />
                ) : (
                  <Play size={18} />
                )}
              </IconButton>
            )}
            <IconButton
              label={`Quan trọng: ${todo.title}`}
              aria-pressed={todo.important}
              className={`icon-button ${todo.important ? "star-on" : ""}`}
              disabled={busy}
              onClick={(event) => {
                setSpinning(todo.id);
                if (todo.important) play("click");
                else {
                  play("star");
                  burstAt(event.currentTarget, 12, [
                    "#FFD166",
                    "#FFFBEB",
                    "#F59E0B",
                  ]);
                }
                star.mutate(todo);
              }}
            >
              <Star
                size={18}
                className={spinning === todo.id ? "star-spin" : undefined}
                onAnimationEnd={() => setSpinning("")}
              />
            </IconButton>
          </li>
        ))}
      </ul>
      {editing && <TodoForm todo={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
