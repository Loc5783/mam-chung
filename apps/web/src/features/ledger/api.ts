import { useQuery } from "@tanstack/react-query";
import { getData, useKey, usePages } from "../../lib/query";
import { Category, Entry, LedgerSummary } from "./types";
/** Features whose figures come from ledger entries. */
export const ledgerData = ["ledger", "reports"];
export function useCategories() {
  const key = useKey("ledger");
  return useQuery({
    queryKey: key("categories"),
    queryFn: async () =>
      (await getData<{ items: Category[] }>("/ledger/categories")).items,
  });
}
export function useLedgerSummary(month: string) {
  const key = useKey("ledger");
  return useQuery({
    queryKey: key("summary", month),
    queryFn: () => getData<LedgerSummary>("/ledger/summary", { month }),
  });
}
export function useEntries(params: {
  month?: string;
  categoryId?: string;
  search?: string;
}) {
  const key = useKey("ledger");
  return usePages<Entry>(key("entries", params), "/ledger/entries", params);
}
