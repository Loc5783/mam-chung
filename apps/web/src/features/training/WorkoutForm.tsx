import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
import { getData, useKey, useSave } from "../../lib/query";
import {
  formatSet,
  muscleGroups,
  trainingData,
  useExercises,
  useTraining,
} from "./api";
import { ExerciseImage } from "./ExerciseImage";
import { NewExercise } from "./ExerciseManager";
import { PlanExercise, planDays, planWeeks, trainingDays } from "./plan";
import { usePlanWeek } from "./planWeek";
import { LastResult, LiftSet, PlanSlot, Workout } from "./types";
type DraftSet = { weight: string; reps: string };
type DraftExercise = {
  exerciseId: string;
  name: string;
  sets: DraftSet[];
  plan?: PlanExercise;
};
const plannedNames = new Set(
  planDays.flatMap((d) => d.exercises.map((e) => e.name)),
);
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
        <div className="exercise-title">
          {value.plan && <ExerciseImage name={value.plan.image} alt="" />}
          <h3>{value.name}</h3>
        </div>
        <IconButton label={`Bỏ ${value.name}`} onClick={onRemove}>
          <Trash2 size={17} />
        </IconButton>
      </div>
      {value.plan && (
        <p className="plan-hint">
          {value.plan.reps} lần, nghỉ {value.plan.rest} giây
        </p>
      )}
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
            placeholder={value.plan?.reps.split(" ")[0]}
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
  planDay,
  onClose,
}: {
  workout?: Workout;
  /** Opens with that day's programme filled in. */
  planDay?: number;
  onClose: () => void;
}) {
  const today = useToday();
  const exercises = useExercises();
  const client = useQueryClient();
  const key = useKey("training");
  const { week, started, setWeek } = usePlanWeek(today);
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
  const [plan, setPlan] = useState<PlanSlot | null>(workout?.plan ?? null);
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
  const add = async (
    ...chosen: { id: string; name: string; plan?: PlanExercise }[]
  ) => {
    setAdding(true);
    const drafts = await Promise.all(
      chosen.map(async ({ id, name, plan }) => {
        // Start from last time's sets; without them an empty set still works.
        const path = `exercises/${id}/last`;
        const params = workout ? { excludeWorkoutId: workout.id } : undefined;
        const last = await client
          .fetchQuery({
            queryKey: key(path, params),
            queryFn: () => getData<LastResult>(`/training/${path}`, params),
          })
          .catch(() => null);
        const before = last?.sets.map(toDraft) ?? [];
        const sets = plan
          ? Array.from({ length: plan.sets[week - 1] }, (_, i) => ({
              weight: (before[i] ?? before.at(-1))?.weight ?? "",
              reps: "",
            }))
          : before.length
            ? before
            : [{ weight: "", reps: "" }];
        return { exerciseId: id, name, sets, plan };
      }),
    );
    setItems((current) => [
      ...current,
      ...drafts.filter(
        (d) => !current.some((e) => e.exerciseId === d.exerciseId),
      ),
    ]);
    setAdding(false);
    setCreating(false);
  };
  const builtIn = (plan: PlanExercise) => {
    const found = exercises.data?.items.find(
      (e) => e.isSystem && e.name === plan.name,
    );
    return found ? [{ ...found, plan }] : [];
  };
  const fill = (day: number) => {
    if (!started) setWeek(week);
    setPlan({ week, day });
    void add(
      ...(planDays.find((d) => d.day === day)?.exercises.flatMap(builtIn) ??
        []),
    );
  };
  const filled = useRef(false);
  useEffect(() => {
    if (!planDay || !exercises.data || filled.current) return;
    filled.current = true;
    fill(planDay);
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const minutes = duration.trim() ? parseDecimal(duration) : null;
    // Planned sets left without reps were not done.
    const done = items
      .map((e) =>
        e.plan ? { ...e, sets: e.sets.filter((set) => set.reps.trim()) } : e,
      )
      .filter((e) => e.sets.length);
    const input = done.map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.map((set) => ({
        weight: set.weight.trim() ? parseDecimal(set.weight) : 0,
        reps: parseDecimal(set.reps),
      })),
    }));
    if (items.length && !input.length)
      return setProblem("Nhập số lần cho ít nhất một hiệp.");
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
        `Kiểm tra lại số kg và số lần của “${done[invalid].name}”.`,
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
      plan,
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
        {!workout && !items.length && (
          <fieldset disabled={adding || !exercises.data}>
            <legend className="field-title">Điền cả buổi, tuần {week}</legend>
            <div className="plan-days">
              {trainingDays.map((d) => (
                <button type="button" key={d.day} onClick={() => fill(d.day)}>
                  <b>{d.label}</b>
                  <span>{d.title}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {items.some((e) => e.plan) && (
          <p className="muted">Hiệp nào để trống số lần thì không được lưu.</p>
        )}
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
              const [id, day] = e.target.value.split("@");
              const chosen = available.find((x) => x.id === id);
              const plan = planDays[Number(day) - 1]?.exercises.find(
                (x) => x.name === chosen?.name,
              );
              if (chosen) void add({ ...chosen, plan });
            }}
          >
            <option value="">{adding ? "Đang thêm…" : "Chọn bài"}</option>
            {planDays.map((d) => {
              const list = d.exercises
                .flatMap(builtIn)
                .filter((e) => available.some((x) => x.id === e.id));
              return list.length ? (
                <optgroup key={d.day} label={`${d.label}: ${d.title}`}>
                  {list.map((e) => (
                    <option key={e.id} value={`${e.id}@${d.day}`}>
                      {e.name} ({e.plan.vi})
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
            {muscleGroups.map((group) => {
              const list = available.filter(
                (e) =>
                  e.muscleGroup === group &&
                  !(e.isSystem && plannedNames.has(e.name)),
              );
              return list.length ? (
                <optgroup key={group} label={`Bài khác: ${group}`}>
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
        <label>
          Buổi trong lịch tập
          <select
            value={plan ? `${plan.week}-${plan.day}` : ""}
            onChange={(e) => {
              const [week, day] = e.target.value.split("-").map(Number);
              setPlan(e.target.value ? { week, day } : null);
            }}
          >
            <option value="">Không theo lịch</option>
            {planWeeks.map((_, i) => (
              <optgroup key={i} label={`Tuần ${i + 1}`}>
                {trainingDays.map((d) => (
                  <option key={d.day} value={`${i + 1}-${d.day}`}>
                    {`${d.label}: ${d.title}`}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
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
