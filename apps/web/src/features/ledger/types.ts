export type EntryType = "income" | "expense";
export type Category = {
  id: string;
  name: string;
  type: EntryType;
  icon: string;
  isSystem: boolean;
};
export type Entry = {
  id: string;
  type: EntryType;
  amount: number;
  date: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  note: string;
};
export type EntryInput = Pick<
  Entry,
  "type" | "amount" | "categoryId" | "date" | "note"
>;
export type LedgerSummary = {
  month: string;
  income: number;
  expense: number;
  net: number;
  byCategory: {
    categoryId: string;
    name: string;
    icon: string;
    type: EntryType;
    amount: number;
  }[];
};
