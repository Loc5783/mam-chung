import { z } from "zod";
import { day, objectId, pagination, revision } from "../../core/schemas";
import { shiftDay } from "../../utils/calendar";
import { BodyMeasure, Range } from "./types";

export const muscleGroups = [
  "Ngực",
  "Lưng",
  "Chân",
  "Vai",
  "Tay",
  "Bụng",
  "Toàn thân",
] as const;

export const emptyQuerySchema = z.object({}).strict();

export const rangeValues = ["30d", "90d", "1y", "all"] as const;
export const rangeSchema = z.enum(rangeValues).default("90d");

export const rangeQuerySchema = z
  .object({
    range: rangeSchema,
  })
  .strict();

export const historyQuerySchema = pagination.strict();

export const strengthProgressQuerySchema = z
  .object({
    exerciseId: objectId,
    range: rangeSchema,
  })
  .strict();

export function rangeStart(today: string, range: Range): string | undefined {
  if (range === "all") return undefined;
  const days = range === "30d" ? 29 : range === "90d" ? 89 : 364;
  return shiftDay(today, -days);
}

export const exerciseCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập tên bài tập.")
      .max(100, "Tên bài tập tối đa 100 ký tự."),
    muscleGroup: z.enum(muscleGroups, {
      errorMap: () => ({ message: "Nhóm cơ không hợp lệ." }),
    }),
  })
  .strict();

export const exerciseLastQuerySchema = z
  .object({
    excludeWorkoutId: objectId.optional(),
  })
  .strict();

export const liftSetSchema = z
  .object({
    weight: z
      .number()
      .finite()
      .min(0, "Mức tạ không được âm.")
      .max(1000, "Mức tạ tối đa 1000 kg."),
    reps: z
      .number()
      .int("Số lần lặp phải là số nguyên.")
      .min(1, "Số lần lặp tối thiểu là 1.")
      .max(1000, "Số lần lặp tối đa là 1000."),
  })
  .strict();

export const workoutExerciseInputSchema = z
  .object({
    exerciseId: objectId,
    sets: z
      .array(liftSetSchema)
      .min(1, "Mỗi bài tập cần ít nhất 1 hiệp.")
      .max(30, "Mỗi bài tập tối đa 30 hiệp."),
  })
  .strict();

export const planSlotSchema = z
  .object({
    week: z
      .number()
      .int("Tuần trong lịch phải là số nguyên.")
      .min(1, "Tuần trong lịch từ 1 đến 5.")
      .max(5, "Tuần trong lịch từ 1 đến 5."),
    day: z
      .number()
      .int("Ngày trong lịch phải là số nguyên.")
      .min(1, "Ngày trong lịch từ 1 đến 7.")
      .max(7, "Ngày trong lịch từ 1 đến 7."),
  })
  .strict();

const workoutFields = {
  date: day,
  durationMinutes: z
    .number()
    .finite()
    .gt(0, "Thời lượng phải lớn hơn 0.")
    .max(1440, "Thời lượng tối đa 1440 phút.")
    .nullable()
    .default(null),
  notes: z.string().trim().max(2000, "Ghi chú tối đa 2000 ký tự.").default(""),
  exercises: z
    .array(workoutExerciseInputSchema)
    .min(1, "Buổi tập cần ít nhất 1 bài tập.")
    .max(30, "Buổi tập tối đa 30 bài tập."),
  /** The programme week and day this workout follows, if any. */
  plan: planSlotSchema.nullable().default(null),
};

export const workoutCreateSchema = z.object(workoutFields).strict();

export const workoutUpdateSchema = z
  .object({
    ...workoutFields,
    revision,
  })
  .strict();

const distanceKmSchema = z
  .number()
  .finite()
  .min(0.01, "Quãng đường tối thiểu là 0,01 km.")
  .max(500, "Quãng đường tối đa là 500 km.")
  .refine(
    (value) => /^\d+(\.\d{1,2})?$/.test(String(value)),
    "Quãng đường tối đa hai chữ số thập phân.",
  );

const runFields = {
  date: day,
  distanceKm: distanceKmSchema,
  durationSeconds: z
    .number()
    .int("Thời gian chạy phải là số nguyên giây.")
    .min(1, "Thời gian chạy tối thiểu là 1 giây.")
    .max(172800, "Thời gian chạy tối đa là 172800 giây."),
  notes: z.string().trim().max(2000, "Ghi chú tối đa 2000 ký tự.").default(""),
};

export const runCreateSchema = z.object(runFields).strict();

export const runUpdateSchema = z
  .object({
    ...runFields,
    revision,
  })
  .strict();

const centimetres = z
  .number()
  .finite()
  .gt(0, "Số đo phải lớn hơn 0.")
  .max(300, "Số đo tối đa 300 cm.")
  .nullable()
  .optional();

const bodyMeasureShape = {
  weight: z
    .number()
    .finite()
    .gt(0, "Cân nặng phải lớn hơn 0.")
    .max(500, "Cân nặng tối đa 500 kg.")
    .nullable()
    .optional(),
  waist: centimetres,
  chest: centimetres,
  shoulders: centimetres,
  hips: centimetres,
  arm: centimetres,
  thigh: centimetres,
  calf: centimetres,
} satisfies Record<BodyMeasure, z.ZodTypeAny>;

export const bodyMeasures = Object.keys(bodyMeasureShape) as BodyMeasure[];

export const bodyWeightPutSchema = z
  .object(bodyMeasureShape)
  .strict()
  .refine(
    (input) => Object.values(input).some((value) => typeof value === "number"),
    "Cần ít nhất một số đo.",
  );

export const revisionBodySchema = z.object({ revision }).strict();
