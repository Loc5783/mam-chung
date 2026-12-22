import { useState } from "react";
import { Dumbbell, Footprints, Trash2 } from "lucide-react";
import {
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Loaded,
  MoreButton,
} from "../../components/ui";
import { apiClient } from "../../lib/apiClient";
import { useAuthStore } from "../auth/store";
import { relativeDay, useToday } from "../../lib/day";
import { formatDuration } from "../../lib/format";
import { useKey, usePages, useSave } from "../../lib/query";
import { activityTitle, editedLabel, formatSet, trainingData } from "./api";
import { planLabel } from "./plan";
import { RunForm } from "./RunForm";
import { Activity } from "./types";
import { WorkoutForm } from "./WorkoutForm";
function RemoveActivity({
  item,
  onClose,
}: {
  item: Activity;
  onClose: () => void;
}) {
  const path = item.kind === "run" ? "runs" : "workouts";
  const remove = useSave(
    () =>
      apiClient.delete(`/training/${path}/${item.id}`, {
        data: { revision: item.revision },
      }),
    { refresh: trainingData, message: "Đã xóa.", onDone: onClose },
  );
  return (
    <ConfirmDialog title="Xóa buổi tập này?" action={remove} onClose={onClose}>
      {activityTitle(item)}
    </ConfirmDialog>
  );
}
export function HistoryTab() {
  const today = useToday();
  const timeZone = useAuthStore((s) => s.user!.timezone);
  const key = useKey("training");
  const history = usePages<Activity>(key("history"), "/training/history");
  const [editing, setEditing] = useState<Activity | null>(null);
  const [removing, setRemoving] = useState<Activity | null>(null);
  const close = () => setEditing(null);
  return (
    <Card>
      <Loaded query={history}>
        {(data) => {
          const items = data.pages.flatMap((p) => p.items);
          return items.length ? (
            <>
              <ul className="rows">
                {items.map((item) => (
                  <li key={item.id}>
                    <span className="row-icon">
                      {item.kind === "run" ? (
                        <Footprints size={18} aria-hidden="true" />
                      ) : (
                        <Dumbbell size={18} aria-hidden="true" />
                      )}
                    </span>
                    <button
                      type="button"
                      className="row-main"
                      onClick={() => setEditing(item)}
                    >
                      <span className="muted">
                        {[
                          relativeDay(item.date, today),
                          item.kind === "strength" &&
                            item.plan &&
                            planLabel(item.plan),
                          item.kind === "run"
                            ? formatDuration(item.durationSeconds)
                            : item.durationMinutes &&
                              `${item.durationMinutes} phút`,
                          item.editedAt &&
                            editedLabel(item.editedAt, timeZone, today),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {item.kind === "run" ? (
                        <span>{activityTitle(item)}</span>
                      ) : (
                        item.exercises.map((e) => (
                          <span key={e.exerciseId}>
                            {e.name}:{" "}
                            <span className="muted">
                              {e.sets.map(formatSet).join(", ")}
                            </span>
                          </span>
                        ))
                      )}
                      {item.notes && (
                        <span className="muted">{item.notes}</span>
                      )}
                    </button>
                    <IconButton
                      label={`Xóa ${activityTitle(item)}`}
                      onClick={() => setRemoving(item)}
                    >
                      <Trash2 size={17} />
                    </IconButton>
                  </li>
                ))}
              </ul>
              <MoreButton query={history} />
            </>
          ) : (
            <EmptyState>Chưa có buổi tập nào.</EmptyState>
          );
        }}
      </Loaded>
      {editing?.kind === "strength" && (
        <WorkoutForm workout={editing} onClose={close} />
      )}
      {editing?.kind === "run" && <RunForm run={editing} onClose={close} />}
      {removing && (
        <RemoveActivity item={removing} onClose={() => setRemoving(null)} />
      )}
    </Card>
  );
}
