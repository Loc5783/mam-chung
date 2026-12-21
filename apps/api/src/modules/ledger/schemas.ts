import { z } from "zod";
import { objectId } from "../../core/schemas";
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
