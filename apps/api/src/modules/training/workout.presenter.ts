import {
  StoredWorkout,
  StoredWorkoutSet,
  Workout,
  WorkoutExercise,
} from "./types";

export function formatStoredWorkout(stored: StoredWorkout): Workout {
  const groups = new Map<
    string,
    { order: number; name: string; sets: StoredWorkoutSet[] }
  >();
  let fallbackOrder = 0;

  for (const set of stored.sets) {
    let group = groups.get(set.exerciseId);
    if (!group) {
      group = {
        order: set.exerciseOrder ?? 1000000 + fallbackOrder++,
        name: set.exerciseName,
        sets: [],
      };
      groups.set(set.exerciseId, group);
    } else if (set.exerciseOrder !== null && set.exerciseOrder < group.order) {
      group.order = set.exerciseOrder;
    }
    group.sets.push(set);
  }

  const exercises: WorkoutExercise[] = [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order)
    .map(([exerciseId, group]) => ({
      exerciseId,
      name: group.name,
      sets: [...group.sets]
        .sort((a, b) => a.setNumber - b.setNumber)
        .map((s) => ({ weight: s.weight, reps: s.reps })),
    }));

  return {
    id: stored.id,
    kind: "strength",
    date: stored.date,
    durationMinutes: stored.durationMinutes,
    notes: stored.notes,
    revision: stored.revision,
    exercises,
    plan: stored.plan ?? null,
    editedAt: stored.editedAt ? stored.editedAt.toISOString() : null,
  };
}
