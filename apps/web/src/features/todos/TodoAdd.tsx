import { useState, type FormEvent } from "react";
import { Button, ErrorText } from "../../components/ui";
import { apiClient } from "../../lib/apiClient";
import { play } from "../../lib/fun";
import { useSave } from "../../lib/query";
import { Recurrence } from "./types";
export const todoData = ["todos"];
export function RecurrenceSelect({
  value,
  onChange,
}: {
  value: Recurrence;
  onChange: (value: Recurrence) => void;
}) {
  return (
    <select
      aria-label="Lặp lại"
      value={value}
      onChange={(e) => onChange(e.target.value as Recurrence)}
    >
      <option value="none">Không lặp</option>
      <option value="daily">Hằng ngày</option>
      <option value="weekly">Hằng tuần</option>
      <option value="monthly">Hằng tháng</option>
    </select>
  );
}
export function TodoAdd({ defaultDeadline }: { defaultDeadline: string }) {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [recurrence, setRecurrence] = useState<Recurrence>("none");
  const save = useSave(
    () =>
      apiClient.post("/todos", {
        title: title.trim(),
        deadline: deadline || null,
        recurrence: deadline ? recurrence : "none",
      }),
    {
      refresh: todoData,
      message: "Đã thêm việc.",
      onDone: () => {
        play("pop");
        setTitle("");
        setDeadline(defaultDeadline);
        setRecurrence("none");
      },
    },
  );
  return (
    <form
      className="stack"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (title.trim() && !save.isPending) save.mutate();
      }}
    >
      <div className="todo-add">
        <input
          aria-label="Việc mới"
          placeholder="Thêm việc cần làm"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        {title.trim() && (
          <>
            <input
              type="date"
              aria-label="Hạn"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
            {deadline && (
              <RecurrenceSelect value={recurrence} onChange={setRecurrence} />
            )}
          </>
        )}
        <Button type="submit" disabled={!title.trim() || save.isPending}>
          Thêm
        </Button>
      </div>
      <ErrorText error={save.error} />
    </form>
  );
}
