import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import {
  Button,
  ErrorText,
  FormActions,
  IconButton,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { apiClient } from "../../lib/apiClient";
import { formatDay, useToday } from "../../lib/day";
import { parseDecimal } from "../../lib/format";
import { getData, useSave } from "../../lib/query";
import {
  formatSet,
  muscleGroups,
  trainingData,
  useExercises,
  useTraining,
} from "./api";
import { NewExercise } from "./ExerciseManager";
import { LastResult, LiftSet, Workout } from "./types";
type DraftSet = { weight: string; reps: string };
type DraftExercise = { exerciseId: string; name: string; sets: DraftSet[] };
const toDraft = (set: LiftSet): DraftSet => ({
  weight: String(set.weight).replace(".", ","),
  reps: String(set.reps),
});
function ExerciseEditor({
  value,
  workoutId,
  onChange,
  onRemove,
}: {
  value: DraftExercise;
  workoutId?: string;
  onChange: (sets: DraftSet[]) => void;
  onRemove: () => void;
}) {
  const last = useTraining<LastResult>(
    `exercises/${value.exerciseId}/last`,
    workoutId ? { excludeWorkoutId: workoutId } : undefined,
  ).data;
  const edit = (index: number, patch: Partial<DraftSet>) =>
    onChange(
      value.sets.map((set, i) => (i === index ? { ...set, ...patch } : set)),
    );
  return (
    <section className="exercise" aria-label={value.name}>
      <div className="card-header">
        <h3>{value.name}</h3>
        <IconButton label={`Bỏ ${value.name}`} onClick={onRemove}>
          <Trash2 size={17} />
        </IconButton>
      </div>
      {last?.date && (
        <p className="muted">
          Lần trước ({formatDay(last.date)}):{" "}
          {last.sets.map(formatSet).join(", ")}
        </p>
      )}
      {value.sets.map((set, i) => (
        <div className="set-row" key={i}>
          <span className="muted">Hiệp {i + 1}</span>
          <input
            inputMode="decimal"
            aria-label={`${value.name}, hiệp ${i + 1}, số kg`}
            value={set.weight}
            onChange={(e) => edit(i, { weight: e.target.value })}
          />
          <span>kg</span>
          <input
            inputMode="numeric"
            aria-label={`${value.name}, hiệp ${i + 1}, số lần`}
            value={set.reps}
            onChange={(e) => edit(i, { reps: e.target.value })}
          />
          <span>lần</span>
          <IconButton
            label={`Xóa hiệp ${i + 1} của ${value.name}`}
            disabled={value.sets.length === 1}
            onClick={() => onChange(value.sets.filter((_, j) => j !== i))}
          >
            <X size={17} />
          </IconButton>
        </div>
      ))}
      <div>
        <Button
          variant="ghost"
          disabled={value.sets.length >= 30}
          onClick={() => onChange([...value.sets, value.sets.at(-1)!])}
        >
          <Plus size={17} /> Thêm hiệp
        </Button>
      </div>
    </section>
  );
}
export function WorkoutForm({
  workout,
  onClose,
}: {
  workout?: Workout;
  onClose: () => void;
}) {
  const today = useToday();
  const exercises = useExercises();
  const [items, setItems] = useState<DraftExercise[]>(
    () =>
      workout?.exercises.map((e) => ({ ...e, sets: e.sets.map(toDraft) })) ??
      [],
  );
  const [date, setDate] = useState(workout?.date ?? today);
  const [duration, setDuration] = useState(
    workout?.durationMinutes ? String(workout.durationMinutes) : "",
  );
  const [notes, setNotes] = useState(workout?.notes ?? "");
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState("");
  const save = useSave<object, unknown>(
    (input) =>
      workout
        ? apiClient.put(`/training/workouts/${workout.id}`, {
            ...input,
            revision: workout.revision,
          })
        : apiClient.post("/training/workouts", input),
    { refresh: trainingData, message: "Đã lưu buổi tập.", onDone: onClose },
  );
  const add = async (exercise: { id: string; name: string }) => {
    setAdding(true);
    // Start from last time's sets; without them an empty set still works.
    const last = await getData<LastResult>(
      `/training/exercises/${exercise.id}/last`,
      workout ? { excludeWorkoutId: workout.id } : undefined,
    ).catch(() => null);
    const sets = last?.sets.length
      ? last.sets.map(toDraft)
      : [{ weight: "", reps: "" }];
    setItems((current) =>
      current.some((e) => e.exerciseId === exercise.id)
        ? current
        : [...current, { exerciseId: exercise.id, name: exercise.name, sets }],
    );
    setAdding(false);
    setCreating(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const minutes = duration.trim() ? parseDecimal(duration) : null;
    const input = items.map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.map((set) => ({
        weight: set.weight.trim() ? parseDecimal(set.weight) : 0,
        reps: parseDecimal(set.reps),
      })),
    }));
    if (!input.length) return setProblem("Thêm ít nhất một bài tập.");
    const invalid = input.findIndex((e) =>
      e.sets.some(
        ({ weight, reps }) =>
          !(weight >= 0 && weight <= 1000) ||
          !(Number.isInteger(reps) && reps >= 1 && reps <= 1000),
      ),
    );
    if (invalid >= 0)
      return setProblem(
        `Kiểm tra lại số kg và số lần của “${items[invalid].name}”.`,
      );
    if (minutes !== null && !(minutes > 0 && minutes <= 1440))
      return setProblem("Thời gian tập chưa đúng.");
    if (!date || date > today)
      return setProblem("Ngày tập phải là hôm nay hoặc trước đó.");
    setProblem("");
    save.mutate({
      date,
      durationMinutes: minutes,
      notes: notes.trim(),
      exercises: input,
    });
  };
  const available = (exercises.data?.items ?? []).filter(
    (e) => !items.some((item) => item.exerciseId === e.id),
  );
  return (
    <Modal
      title={workout ? "Sửa buổi tập tạ" : "Ghi buổi tập tạ"}
      onClose={onClose}
      busy={save.isPending}
    >
      <form className="form" onSubmit={submit} noValidate>
        {items.map((item) => (
          <ExerciseEditor
            key={item.exerciseId}
            value={item}
            workoutId={workout?.id}
            onChange={(sets) =>
              setItems((current) =>
                current.map((e) =>
                  e.exerciseId === item.exerciseId ? { ...e, sets } : e,
                ),
              )
            }
            onRemove={() =>
              setItems((current) =>
                current.filter((e) => e.exerciseId !== item.exerciseId),
              )
            }
          />
        ))}
        <label>
          Thêm bài tập
          <select
            value=""
            disabled={adding || items.length >= 30}
            onChange={(e) => {
              const chosen = available.find((x) => x.id === e.target.value);
              if (chosen) void add(chosen);
            }}
          >
            <option value="">{adding ? "Đang thêm…" : "Chọn bài"}</option>
            {muscleGroups.map((group) => {
              const list = available.filter((e) => e.muscleGroup === group);
              return list.length ? (
                <optgroup key={group} label={group}>
                  {list.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        <ErrorText error={exercises.error} />
        {creating ? (
          <NewExercise onCreated={(e) => void add(e)} />
        ) : (
          <div>
            <Button variant="ghost" onClick={() => setCreating(true)}>
              Tạo bài chưa có trong danh sách
            </Button>
          </div>
        )}
        <div className="form-row">
          <label>
            Ngày
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Số phút
            <input
              inputMode="numeric"
              placeholder="Không bắt buộc"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
        </div>
        <label>
          Ghi chú
          <input
            maxLength={2000}
            placeholder="Không bắt buộc"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {problem && (
          <p className="error-box" role="alert">
            {problem}
          </p>
        )}
        <ErrorText error={save.error} />
        <FormActions busy={save.isPending} onCancel={onClose} />
      </form>
    </Modal>
  );
}
