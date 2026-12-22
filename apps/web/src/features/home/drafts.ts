import { apiClient } from "../../lib/apiClient";
import { formatNumber, parseDecimal } from "../../lib/format";
import { ledgerData } from "../ledger/api";
import { todoData } from "../todos/TodoAdd";
import { Recurrence } from "../todos/types";
import { trainingData } from "../training/api";

/** One item Bé Mầm read from the sentence, as the server sends it. */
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

/** A card the owner can still change before it is saved. */
export type Draft = (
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
      /** Empty when the task has no deadline. */
      deadline: string;
      recurrence: Recurrence;
      important: boolean;
    }
  | { kind: "weight"; kg: string; date: string }
) & { id: number };

export function toDraft(item: ParsedItem, id: number): Draft {
  if (item.kind === "todo")
    return { ...item, id, deadline: item.deadline ?? "", recurrence: "none" };
  if (item.kind === "weight") return { ...item, id, kg: formatNumber(item.kg) };
  return { ...item, id };
}

/** Why the card cannot be saved yet; empty when it can. */
export function problemOf(draft: Draft): string {
  if (draft.kind === "todo") return draft.title.trim() ? "" : "Nhập tên việc.";
  if (draft.kind === "weight") {
    const kg = parseDecimal(draft.kg);
    if (!(kg > 0 && kg <= 500)) return "Nhập cân nặng từ 0 tới 500 kg.";
    return draft.date ? "" : "Chọn ngày.";
  }
  if (!draft.amount) return "Nhập số tiền.";
  if (!draft.categoryId) return "Chọn danh mục.";
  return draft.date ? "" : "Chọn ngày.";
}

/** Saves the card the same way its own page does. */
export function saveDraft(draft: Draft) {
  if (draft.kind === "todo")
    return apiClient.post("/todos", {
      title: draft.title.trim(),
      deadline: draft.deadline || null,
      important: draft.important,
      recurrence: draft.deadline ? draft.recurrence : "none",
    });
  if (draft.kind === "weight")
    return apiClient.put(`/training/body-weight/${draft.date}`, {
      weight: parseDecimal(draft.kg),
    });
  return apiClient.post("/ledger/entries", {
    type: draft.kind,
    amount: draft.amount,
    categoryId: draft.categoryId,
    date: draft.date,
    note: draft.note.trim(),
  });
}

/** The data to load again once the card is saved. */
export const refreshOf = (draft: Draft) =>
  draft.kind === "todo"
    ? todoData
    : draft.kind === "weight"
      ? trainingData
      : ledgerData;
