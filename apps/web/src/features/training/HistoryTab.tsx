import { useState } from "react";
import { ChevronRight, Dumbbell, Trash2 } from "lucide-react";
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
import { slideIn } from "../../lib/motion";
import { useKey, usePages, useSave } from "../../lib/query";
import {
  editedLabel,
  formatSet,
  historyWeeks,
  trainingData,
  weekSummary,
  weekTitle,
  workoutTitle,
} from "./api";
import { planLabel } from "./plan";
import { Activity, Workout } from "./types";
import { WorkoutForm } from "./WorkoutForm";
function RemoveWorkout({
  workout,
  onClose,
}: {
  workout: Workout;
  onClose: () => void;
}) {
  const remove = useSave(
    () =>
      apiClient.delete(`/training/workouts/${workout.id}`, {
        data: { revision: workout.revision },
      }),
    { refresh: trainingData, message: "Đã xóa.", onDone: onClose },
  );
  return (
    <ConfirmDialog title="Xóa buổi tập này?" action={remove} onClose={onClose}>
      {workoutTitle(workout)}
    </ConfirmDialog>
  );
}
export function HistoryTab() {
  const today = useToday();
  const timeZone = useAuthStore((s) => s.user!.timezone);
  const key = useKey("training");
  const history = usePages<Activity>(key("history"), "/training/history", {
    limit: 100,
  });
  const [editing, setEditing] = useState<Workout | null>(null);
  const [removing, setRemoving] = useState<Workout | null>(null);
  const close = () => setEditing(null);
  const row = (item: Workout) => (
    <li key={item.id}>
      <span className="row-icon">
        <Dumbbell size={18} aria-hidden="true" />
      </span>
      <button
        type="button"
        className="row-main"
        onClick={() => setEditing(item)}
      >
        <span className="muted">
          {[
            relativeDay(item.date, today),
            item.plan && planLabel(item.plan),
            item.durationMinutes && `${item.durationMinutes} phút`,
            item.editedAt && editedLabel(item.editedAt, timeZone, today),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {item.exercises.map((e) => (
          <span key={e.exerciseId}>
            {e.name}:{" "}
            <span className="muted">{e.sets.map(formatSet).join(", ")}</span>
          </span>
        ))}
        {item.notes && <span className="muted">{item.notes}</span>}
      </button>
      <IconButton
        label={`Xóa ${workoutTitle(item)}`}
        onClick={() => setRemoving(item)}
      >
        <Trash2 size={17} />
      </IconButton>
    </li>
  );
  return (
    <>
      <Loaded query={history}>
        {(data) => {
          // Runs logged before running left the web are skipped.
          const weeks = historyWeeks(
            data.pages
              .flatMap((p) => p.items)
              .filter((item): item is Workout => item.kind === "strength"),
          );
          // The oldest week may go on in the next page, so it waits for it.
          if (history.hasNextPage && weeks.length > 1) weeks.pop();
          return weeks.length ? (
            <div className="weeks">
              {weeks.map((week, i) => (
                <details key={week.monday} className="week" open={i === 0}>
                  <summary
                    onClick={(event) => {
                      const box = event.currentTarget
                        .parentElement as HTMLDetailsElement;
                      // Opening a week brings its rows in, as on a new page.
                      if (!box.open)
                        requestAnimationFrame(() =>
                          slideIn(box.querySelectorAll(".rows > li")),
                        );
                    }}
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                    <span className="week-title">
                      {weekTitle(week.monday, today)}
                    </span>
                    <span className="muted">{weekSummary(week)}</span>
                  </summary>
                  <ul className="rows">{week.workouts.map(row)}</ul>
                </details>
              ))}
              <MoreButton query={history} />
            </div>
          ) : (
            <Card>
              <EmptyState>Chưa có buổi tập nào.</EmptyState>
            </Card>
          );
        }}
      </Loaded>
      {editing && <WorkoutForm workout={editing} onClose={close} />}
      {removing && (
        <RemoveWorkout workout={removing} onClose={() => setRemoving(null)} />
      )}
    </>
  );
}
