import { z } from "zod";
import { month } from "../../core/schemas";
export const query = z
  .object({
    months: z.coerce
      .number()
      .refine((n) => n === 6 || n === 12, "Chọn 6 hoặc 12 tháng.")
      .default(6),
    endMonth: month.optional(),
  })
  .strict();
