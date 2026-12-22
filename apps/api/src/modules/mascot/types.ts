export type ReaderInput = {
  text: string;
  /** yyyy-MM-dd in the user's timezone. */
  today: string;
  /** Category names, no repeats, in list order. */
  expense: string[];
  income: string[];
};
export interface SentenceReader {
  /** The items Claude found, unchecked; [] when Claude declines. Throws AppError AI_* on failure. */
  read(input: ReaderInput): Promise<unknown[]>;
}
export type ParsedItem =
  | {
      kind: "expense" | "income";
      amount: number;
      categoryId: string;
      date: string;
      note: string;
    }
  | {
      kind: "todo";
      title: string;
      deadline: string | null;
      important: boolean;
    }
  | { kind: "weight"; kg: number; date: string };
