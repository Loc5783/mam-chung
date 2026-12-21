import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useUiStore } from "../app/store";
import { useAuthStore } from "../features/auth/store";
import { apiClient, parseApiError } from "./apiClient";
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};
/** Every cached entry belongs to one feature and one account. */
export function useKey(feature: string) {
  const userId = useAuthStore((s) => s.user!.id);
  return (...rest: unknown[]) => [feature, userId, ...rest];
}
export async function getData<T>(url: string, params?: object) {
  return (await apiClient.get<T>(url, { params })).data;
}
export function usePages<T>(
  queryKey: unknown[],
  url: string,
  params: object = {},
) {
  return useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) =>
      getData<Page<T>>(url, { ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
  });
}
/**
 * Runs a write, then refreshes the features it affects. A record changed or
 * deleted elsewhere is refreshed too, so the screen never keeps a stale copy.
 */
export function useSave<V = void, R = unknown>(
  work: (value: V) => Promise<R>,
  options: {
    refresh: string[];
    message?: string | ((result: R) => string);
    onDone?: (result: R) => void;
  },
) {
  const client = useQueryClient();
  const notify = useUiStore((s) => s.notify);
  const refresh = () =>
    Promise.all(
      options.refresh.map((feature) =>
        client.invalidateQueries({ queryKey: [feature] }),
      ),
    );
  return useMutation({
    mutationFn: work,
    onSuccess: (result) => {
      void refresh();
      if (options.message)
        notify(
          typeof options.message === "string"
            ? options.message
            : options.message(result),
        );
      options.onDone?.(result);
    },
    onError: (error) => {
      const info = parseApiError(error);
      if (info.isConflict || info.isNotFound) void refresh();
    },
  });
}
export function useDebounced<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return settled;
}
