import { useState, type FormEvent } from "react";
import { Repeat, Star } from "lucide-react";
import {
  Button,
  ErrorText,
  FormActions,
  IconButton,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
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
  const [title, setTitle] = useState(todo.title);
  const [deadline, setDeadline] = useState(todo.deadline ?? "");
  const [important, setImportant] = useState(todo.important);
  const [recurrence, setRecurrence] = useState(todo.recurrence);
  const { revision } = todo;
  const save = useSave(
    () =>
      apiClient.patch(`/todos/${todo.id}`, {
        title: title.trim(),
        deadline: deadline || null,
        important,
        recurrence: deadline ? recurrence : "none",
        revision,
      }),
    { refresh: todoData, message: "Đã lưu.", onDone: onClose },
  );
  const remove = useSave(
    () => apiClient.delete(`/todos/${todo.id}`, { data: { revision } }),
    { refresh: todoData, message: "Đã xóa việc.", onDone: onClose },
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
export function TodoList({ items }: { items: Todo[] }) {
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
  const busy = toggle.isPending || star.isPending;
  const [finishing, setFinishing] = useState("");
  const [spinning, setSpinning] = useState("");
  return (
    <>
      <ErrorText error={toggle.error ?? star.error} />
      <ul className="rows">
        {items.map((todo) => (
          <li
            key={todo.id}
            className={finishing === todo.id ? "finishing" : ""}
          >
            <input
              type="checkbox"
              aria-label={`Xong: ${todo.title}`}
              checked={todo.done || finishing === todo.id}
              disabled={busy}
              onChange={(event) => {
                if (todo.done) play("uncheck");
                else {
                  setFinishing(todo.id);
                  burstAt(event.currentTarget, 22);
                  // The last task left in the list gets the cheer instead.
                  if (
                    items.some((other) => other.id !== todo.id && !other.done)
                  )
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
              <span className={todo.done ? "done-text" : ""}>{todo.title}</span>
              {todo.deadline && (
                <span className="muted">
                  <span className={todo.overdue ? "overdue" : ""}>
                    {todo.overdue && "Quá hạn · "}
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
            </button>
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
