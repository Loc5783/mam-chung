import { useSyncExternalStore, useMemo } from "react";
import { useUiStore } from "../../app/store";
import { apiClient, parseApiError } from "../../lib/apiClient";
import { queryClient } from "../../lib/queryClient";
import { useAuthStore } from "../auth/store";
import type { Todo } from "./types";

export type Running = {
  todoId: string;
  title: string;
  estimateMinutes: number | null;
  before: number;
  startedAt: number;
};
const key = (userId: string) => "mam-chung-timer:" + userId;
const changed = "mam-chung-timer-change";
function parse(raw: string | null): Running | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export const readTimer = (userId: string) =>
  parse(localStorage.getItem(key(userId)));
export const elapsed = (timer: Running, now = Date.now()) =>
  Math.min(43200, Math.max(0, Math.floor((now - timer.startedAt) / 1000)));

function subscribe(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key?.startsWith("mam-chung-timer:")) {
      update();
      void queryClient.invalidateQueries({ queryKey: ["todos"] });
    }
  }
  window.addEventListener("storage", sync);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(changed, update);
  };
}
export function useTimer() {
  const userId = useAuthStore((s) => s.user?.id);
  const raw = useSyncExternalStore(subscribe, () =>
    userId ? localStorage.getItem(key(userId)) : null,
  );
  return useMemo(() => parse(raw), [raw]);
}
function write(userId: string, timer: Running | null) {
  if (timer) localStorage.setItem(key(userId), JSON.stringify(timer));
  else localStorage.removeItem(key(userId));
  window.dispatchEvent(new Event(changed));
}
export function updateTimer(userId: string, todo: Todo, deleted = false) {
  const current = readTimer(userId);
  if (current?.todoId === todo.id)
    write(
      userId,
      deleted
        ? null
        : {
            ...current,
            title: todo.title,
            estimateMinutes: todo.estimateMinutes,
          },
    );
}

const saving = new Set<string>();
export async function changeTimer(
  userId: string,
  expected: Running | null,
  next?: Todo,
): Promise<boolean> {
  const matches = () => {
    const current = readTimer(userId);
    return (
      current?.todoId === expected?.todoId &&
      current?.startedAt === expected?.startedAt
    );
  };
  async function save() {
    if (!matches()) return false;
    const seconds = expected ? elapsed(expected) : 0;
    if (expected && seconds) {
      try {
        await apiClient.post("/todos/" + expected.todoId + "/time", {
          seconds,
        });
      } catch (error) {
        const info = parseApiError(error);
        useUiStore
          .getState()
          .notify(info.isNotFound ? "Việc này đã bị xóa." : info.message);
        if (!info.isNotFound) return false;
        if (matches()) write(userId, null);
        void queryClient.invalidateQueries({ queryKey: ["todos", userId] });
        return false;
      }
      void queryClient.invalidateQueries({ queryKey: ["todos", userId] });
    }
    if (!matches()) return false;
    write(
      userId,
      next
        ? {
            todoId: next.id,
            title: next.title,
            estimateMinutes: next.estimateMinutes,
            before: next.timeSpentSeconds,
            startedAt: Date.now(),
          }
        : null,
    );
    return true;
  }
  if (saving.has(userId)) return false;
  saving.add(userId);
  try {
    return await (navigator.locks
      ? navigator.locks.request(key(userId), save)
      : save());
  } finally {
    saving.delete(userId);
  }
}
