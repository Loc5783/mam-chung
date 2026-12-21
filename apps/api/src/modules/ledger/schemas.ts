import { z } from "zod";
import { objectId, money, month, day, pagination } from "../../core/schemas";
const type = z.enum(["income", "expense"]);
export const category = z
  .object({
    type,
    name: z.string().trim().min(1).max(60),
    icon: z.string().trim().min(1).optional(),
  })
  .strict();
export const editCategory = category.omit({ type: true }).partial();
export const replacement = z
  .object({ replacementId: objectId.optional() })
  .strict();
export const entry = z
  .object({
    type,
    amount: money,
    date: day,
    categoryId: objectId,
    note: z.string().trim().max(1200).optional(),
  })
  .strict();
export const summary = z.object({ month: month.optional() }).strict();
export const query = pagination
  .extend({
    ...summary.shape,
    type: type.optional(),
    categoryId: objectId.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();
