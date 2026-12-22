import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getData, Page, useKey } from "../../lib/query";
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
/** Entries shown on one page of the book. */
export const entriesPerPage = 15;
export function useEntries(params: {
  month?: string;
  categoryId?: string;
  search?: string;
  page: number;
}) {
  const key = useKey("ledger");
  return useQuery({
    queryKey: key("entries", params),
    queryFn: () =>
      getData<Page<Entry>>("/ledger/entries", {
        ...params,
        limit: entriesPerPage,
      }),
    // The open page stays on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}
