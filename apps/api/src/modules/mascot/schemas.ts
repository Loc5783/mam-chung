import { z } from "zod";
export const parseBodySchema = z
  .object({ text: z.string().trim().min(1).max(500) })
  .strict();
export const iconsBodySchema = z
  .object({ name: z.string().trim().min(1).max(60) })
  .strict();
