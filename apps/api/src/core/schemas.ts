import { z } from "zod";
import { validDateOnly } from "../utils/dates";
export const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Mã tài nguyên không hợp lệ.")
  .transform((value) => value.toLowerCase());
export const day = z
  .string()
  .refine(validDateOnly, "Ngày không hợp lệ (yyyy-MM-dd).");
export const month = z
  .string()
  .refine(
    (value) => validDateOnly(value + "-01"),
    "Tháng không hợp lệ (yyyy-MM).",
  );
export const money = z
  .number()
  .int("Số tiền phải là số nguyên VND.")
  .positive("Số tiền phải lớn hơn 0.")
  .max(Number.MAX_SAFE_INTEGER, "Số tiền vượt giới hạn an toàn.");
export const revision = z.number().int().nonnegative();
export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
