import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
/** Opens a form from a link such as ?add=1, and forgets it when closed. */
export function useAddParam() {
  const [params, setParams] = useSearchParams();
  const set = useCallback(
    (value: string | null) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set("add", value);
          else next.delete("add");
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  return [params.get("add"), set] as const;
}
