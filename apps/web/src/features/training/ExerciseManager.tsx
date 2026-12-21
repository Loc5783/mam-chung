import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Button,
  EmptyState,
  ErrorText,
  IconButton,
  Loaded,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { apiClient } from "../../lib/apiClient";
import { useSave } from "../../lib/query";
import { muscleGroups, trainingData, useExercises } from "./api";
import { Exercise } from "./types";
/** Not a <form>: it is also used inside the workout form. */
export function NewExercise({
  onCreated,
}: {
  onCreated?: (exercise: Exercise) => void;
}) {
  const [name, setName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState(muscleGroups[0]);
  const create = useSave(
    async () =>
      (
        await apiClient.post<Exercise>("/training/exercises", {
          name: name.trim(),
          muscleGroup,
        })
      ).data,
    {
      refresh: trainingData,
      message: "Đã thêm bài tập.",
      onDone: (exercise) => {
        setName("");
        onCreated?.(exercise);
      },
    },
  );
  return (
    <div className="form">
      <div className="form-row">
        <label>
          Tên bài tập mới
          <input
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (name.trim() && !create.isPending) create.mutate();
            }}
          />
        </label>
        <label>
          Nhóm cơ
          <select
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
          >
            {muscleGroups.map((group) => (
              <option key={group}>{group}</option>
            ))}
          </select>
        </label>
      </div>
      <ErrorText error={create.error} />
      <div className="form-actions">
        <Button
          variant="outline"
          disabled={!name.trim() || create.isPending}
          onClick={() => create.mutate()}
        >
          Thêm bài tập
        </Button>
      </div>
    </div>
  );
}
export function ExerciseManager({ onClose }: { onClose: () => void }) {
  const exercises = useExercises();
  const remove = useSave(
    (id: string) => apiClient.delete(`/training/exercises/${id}`),
    { refresh: trainingData, message: "Đã xóa bài tập." },
  );
  return (
    <Modal title="Bài tập của bạn" onClose={onClose}>
      <NewExercise />
      <ErrorText error={remove.error} />
      <Loaded query={exercises}>
        {({ items }) => {
          const own = items.filter((e) => !e.isSystem);
          return own.length ? (
            <ul className="rows">
              {own.map((e) => (
                <li key={e.id}>
                  <span className="row-main">
                    {e.name}
                    <span className="muted">{e.muscleGroup}</span>
                  </span>
                  <IconButton
                    label={`Xóa ${e.name}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(e.id)}
                  >
                    <Trash2 size={17} />
                  </IconButton>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              Bạn chưa tự thêm bài nào. Các bài có sẵn vẫn chọn được khi ghi
              buổi tập.
            </EmptyState>
          );
        }}
      </Loaded>
    </Modal>
  );
}
