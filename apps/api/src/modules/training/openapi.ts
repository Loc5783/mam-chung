import { muscleGroups } from "./schemas";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const id = { type: "string", pattern: "^[a-fA-F0-9]{24}$" };
const day = { type: "string", format: "date" };
const revision = { type: "integer", minimum: 0 };
const notes = { type: "string", maxLength: 2000, default: "" };

const obj = (
  properties: Record<string, unknown>,
  required: string[] = [],
  strict = false,
) => ({
  type: "object",
  properties,
  required,
  ...(strict ? { additionalProperties: false } : {}),
});

const content = (schema: unknown) => ({ "application/json": { schema } });

const idParam = { name: "id", in: "path", required: true, schema: id };

function op(
  summary: string,
  result: unknown,
  parameters: unknown[] = [],
  input?: string,
  code = 200,
) {
  return {
    tags: ["Tập luyện"],
    summary,
    security: [{ bearerAuth: [] }],
    parameters,
    ...(input
      ? { requestBody: { required: true, content: content(ref(input)) } }
      : {}),
    responses: {
      [code]: {
        description: code === 204 ? "Đã xóa" : "Thành công",
        ...(code === 204 ? {} : { content: content(result) }),
      },
      400: { description: "Dữ liệu không hợp lệ" },
      401: { description: "Chưa đăng nhập" },
      403: { description: "Không được xóa bài tập mặc định" },
      404: { description: "Không tìm thấy tài nguyên" },
      409: { description: "Xung đột phiên bản revision" },
    },
  };
}

export const trainingSchemas = {
  TrainingExerciseInput: obj(
    {
      name: { type: "string", minLength: 1, maxLength: 100 },
      muscleGroup: { type: "string", enum: [...muscleGroups] },
    },
    ["name", "muscleGroup"],
    true,
  ),
  TrainingExercise: obj(
    {
      id,
      name: { type: "string" },
      muscleGroup: { type: "string", enum: [...muscleGroups] },
      isSystem: { type: "boolean" },
    },
    ["id", "name", "muscleGroup", "isSystem"],
  ),
  TrainingLiftSet: obj(
    {
      weight: { type: "number", minimum: 0, maximum: 1000 },
      reps: { type: "integer", minimum: 1, maximum: 1000 },
    },
    ["weight", "reps"],
    true,
  ),
  TrainingWorkoutExerciseInput: obj(
    {
      exerciseId: id,
      sets: {
        type: "array",
        minItems: 1,
        maxItems: 30,
        items: ref("TrainingLiftSet"),
      },
    },
    ["exerciseId", "sets"],
    true,
  ),
  TrainingWorkoutInput: obj(
    {
      date: day,
      durationMinutes: {
        type: "number",
        exclusiveMinimum: true,
        minimum: 0,
        maximum: 1440,
        nullable: true,
      },
      notes,
      exercises: {
        type: "array",
        minItems: 1,
        maxItems: 30,
        items: ref("TrainingWorkoutExerciseInput"),
      },
    },
    ["date", "exercises"],
    true,
  ),
  TrainingWorkoutUpdate: obj(
    {
      date: day,
      durationMinutes: {
        type: "number",
        exclusiveMinimum: true,
        minimum: 0,
        maximum: 1440,
        nullable: true,
      },
      notes,
      exercises: {
        type: "array",
        minItems: 1,
        maxItems: 30,
        items: ref("TrainingWorkoutExerciseInput"),
      },
      revision,
    },
    ["date", "exercises", "revision"],
    true,
  ),
  TrainingWorkout: obj(
    {
      id,
      kind: { type: "string", enum: ["strength"] },
      date: day,
      durationMinutes: { type: "number", nullable: true },
      notes: { type: "string" },
      revision,
      exercises: {
        type: "array",
        items: obj(
          {
            exerciseId: id,
            name: { type: "string" },
            sets: { type: "array", items: ref("TrainingLiftSet") },
          },
          ["exerciseId", "name", "sets"],
        ),
      },
    },
    ["id", "kind", "date", "durationMinutes", "notes", "revision", "exercises"],
  ),
  TrainingDeleteRevision: obj({ revision }, ["revision"], true),
  TrainingLastExercise: obj(
    {
      date: { ...day, nullable: true },
      sets: { type: "array", items: ref("TrainingLiftSet") },
    },
    ["date", "sets"],
  ),
};

export const trainingPaths = {
  "/training/exercises": {
    get: op(
      "Danh sách bài tập hệ thống và bài tập riêng",
      obj({ items: { type: "array", items: ref("TrainingExercise") } }, [
        "items",
      ]),
    ),
    post: op(
      "Tạo bài tập riêng",
      ref("TrainingExercise"),
      [],
      "TrainingExerciseInput",
      201,
    ),
  },
  "/training/exercises/{id}": {
    delete: op("Xóa bài tập riêng", {}, [idParam], undefined, 204),
  },
  "/training/exercises/{id}/last": {
    get: op(
      "Hiệp tập hoàn thành gần nhất của bài tập",
      ref("TrainingLastExercise"),
      [
        idParam,
        {
          name: "excludeWorkoutId",
          in: "query",
          required: false,
          schema: id,
        },
      ],
    ),
  },
  "/training/workouts": {
    post: op(
      "Lưu trọn buổi tập tạ trong một transaction",
      ref("TrainingWorkout"),
      [],
      "TrainingWorkoutInput",
      201,
    ),
  },
  "/training/workouts/{id}": {
    get: op("Chi tiết buổi tập tạ", ref("TrainingWorkout"), [idParam]),
    put: op(
      "Cập nhật buổi tập tạ",
      ref("TrainingWorkout"),
      [idParam],
      "TrainingWorkoutUpdate",
    ),
    delete: op("Xóa buổi tập tạ", {}, [idParam], "TrainingDeleteRevision", 204),
  },
};
