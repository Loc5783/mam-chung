import { z } from "zod";
import { objectId, day, pagination, revision } from "../../core/schemas";

export const recurrenceValues = ["none", "daily", "weekly", "monthly"] as const;
export const todoViewValues = ["today", "expired", "open", "done"] as const;

export const emptyQuerySchema = z.object({}).strict();

export const todoListQuerySchema = pagination
  .extend({
    view: z.enum(todoViewValues).default("open"),
  })
  .strict();

export const todoStatsQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .refine((n) => [7, 30, 90].includes(n), "Chọn 7, 30 hoặc 90 ngày.")
      .default(30),
  })
  .strict();

const titleSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập tên việc cần làm.")
  .max(200, "Tên việc cần làm tối đa 200 ký tự.");

const estimateMinutes = z.number().int().min(1).max(1440).nullable().optional();
export const todoTimeSchema = z
  .object({ seconds: z.number().int().min(1).max(43200) })
  .strict();
export const todoCreateSchema = z
  .object({
    title: titleSchema,
    deadline: day.nullable().optional(),
    estimateMinutes,
    important: z.boolean().optional(),
    recurrence: z.enum(recurrenceValues).optional(),
  })
  .strict();

export const todoUpdateSchema = z
  .object({
    revision,
    title: titleSchema.optional(),
    deadline: day.nullable().optional(),
    estimateMinutes,
    important: z.boolean().optional(),
    recurrence: z.enum(recurrenceValues).optional(),
  })
  .strict();

export const todoRevisionSchema = z.object({ revision }).strict();
export const todoOrderSchema = z
  .object({
    ids: z
      .array(objectId.transform((id) => id.toLowerCase()))
      .min(1)
      .max(200)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();
