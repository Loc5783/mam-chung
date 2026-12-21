import { z } from "zod";
import { money, day, pagination } from "../../core/schemas";
const notes = z.string().max(1000).optional();
export const goal = z
  .object({
    name: z.string().trim().min(1).max(100),
    targetAmount: money,
    deadline: day.nullable().optional(),
    notes,
  })
  .strict();
export const contribution = z
  .object({ amount: money, date: day, notes })
  .strict();
export const query = pagination.strict();
