import { z } from "zod";
import { day, objectId, revision } from "../../core/schemas";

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
};

export const workoutCreateSchema = z.object(workoutFields).strict();

export const workoutUpdateSchema = z
  .object({
    ...workoutFields,
    revision,
  })
  .strict();

export const revisionBodySchema = z.object({ revision }).strict();
