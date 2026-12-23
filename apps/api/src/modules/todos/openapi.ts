import { recurrenceValues, todoViewValues } from "./schemas";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const id = { type: "string", pattern: "^[a-fA-F0-9]{24}$" };
const day = { type: "string", format: "date" };
const revision = { type: "integer", minimum: 0 };
const estimateMinutes = {
  type: "integer",
  minimum: 1,
  maximum: 1440,
  nullable: true,
};
const count = { type: "integer", minimum: 0 };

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
  description = "Thành công",
) {
  return {
    tags: ["Việc cần làm"],
    summary,
    security: [{ bearerAuth: [] }],
    parameters,
    ...(input
      ? { requestBody: { required: true, content: content(ref(input)) } }
      : {}),
    responses: {
      [code]: {
        description,
        ...(code === 204 ? {} : { content: content(result) }),
      },
      400: { description: "Dữ liệu không hợp lệ" },
      401: { description: "Chưa đăng nhập" },
      404: { description: "Không tìm thấy tài nguyên" },
      409: { description: "Xung đột phiên bản revision" },
    },
  };
}

export const todoSchemas = {
  Todo: obj(
    {
      id,
      title: { type: "string" },
      deadline: { ...day, nullable: true },
      estimateMinutes,
      important: { type: "boolean" },
      recurrence: { type: "string", enum: [...recurrenceValues] },
      done: { type: "boolean" },
      completedAt: { type: "string", format: "date-time", nullable: true },
      timeSpentSeconds: count,
      overdue: { type: "boolean" },
      revision,
    },
    [
      "id",
      "title",
      "deadline",
      "important",
      "recurrence",
      "done",
      "completedAt",
      "estimateMinutes",
      "timeSpentSeconds",
      "overdue",
      "revision",
    ],
  ),
  TodoCreateInput: obj(
    {
      title: { type: "string", minLength: 1, maxLength: 200 },
      deadline: { ...day, nullable: true },
      estimateMinutes,
      important: { type: "boolean" },
      recurrence: { type: "string", enum: [...recurrenceValues] },
    },
    ["title"],
    true,
  ),
  TodoUpdateInput: obj(
    {
      revision,
      title: { type: "string", minLength: 1, maxLength: 200 },
      deadline: { ...day, nullable: true },
      estimateMinutes,
      important: { type: "boolean" },
      recurrence: { type: "string", enum: [...recurrenceValues] },
    },
    ["revision"],
    true,
  ),
  TodoTimeInput: obj(
    { seconds: { type: "integer", minimum: 1, maximum: 43200 } },
    ["seconds"],
    true,
  ),
  TodoOrderInput: obj(
    {
      ids: {
        type: "array",
        items: id,
        minItems: 1,
        maxItems: 200,
        uniqueItems: true,
      },
    },
    ["ids"],
    true,
  ),
  TodoRevisionInput: obj({ revision }, ["revision"], true),
  TodoCompleteResponse: obj(
    {
      item: ref("Todo"),
      next: { ...ref("Todo"), nullable: true },
    },
    ["item", "next"],
  ),
  TodoSummary: obj(
    {
      today: { type: "integer" },
      timeSpentSeconds: count,
      overdue: { type: "integer" },
      items: { type: "array", maxItems: 5, items: ref("Todo") },
    },
    ["today", "overdue", "items"],
  ),
  TodoStats: obj(
    {
      days: {
        type: "array",
        items: obj({ date: day, done: count, open: count }, [
          "date",
          "done",
          "open",
        ]),
      },
      done: count,
      onTime: count,
      late: count,
      open: obj(
        { overdue: count, today: count, upcoming: count, noDeadline: count },
        ["overdue", "today", "upcoming", "noDeadline"],
      ),
    },
    ["days", "done", "onTime", "late", "open"],
  ),
};

export const todoPaths = {
  "/todos": {
    get: op(
      "Danh sách việc cần làm theo bộ lọc view",
      obj(
        {
          items: { type: "array", items: ref("Todo") },
          total: { type: "integer" },
          page: { type: "integer" },
          limit: { type: "integer" },
        },
        ["items", "total", "page", "limit"],
      ),
      [
        {
          name: "view",
          in: "query",
          required: false,
          schema: {
            type: "string",
            enum: [...todoViewValues],
            default: "open",
          },
        },
        {
          name: "page",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, default: 1 },
        },
        {
          name: "limit",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        },
      ],
    ),
    post: op("Tạo việc cần làm", ref("Todo"), [], "TodoCreateInput", 201),
  },
  "/todos/order": {
    put: op(
      "Xếp thứ tự việc hôm nay",
      {},
      [],
      "TodoOrderInput",
      204,
      "Đã lưu thứ tự",
    ),
  },
  "/todos/{id}": {
    patch: op(
      "Cập nhật việc cần làm",
      ref("Todo"),
      [idParam],
      "TodoUpdateInput",
    ),
    delete: op(
      "Xóa việc cần làm",
      {},
      [idParam],
      "TodoRevisionInput",
      204,
      "Đã xóa",
    ),
  },
  "/todos/{id}/time": {
    post: op("Cộng thời gian đã làm", ref("Todo"), [idParam], "TodoTimeInput"),
  },
  "/todos/{id}/complete": {
    post: op(
      "Đánh dấu hoàn thành và sinh kỳ kế tiếp nếu lặp lại",
      ref("TodoCompleteResponse"),
      [idParam],
      "TodoRevisionInput",
    ),
  },
  "/todos/{id}/reopen": {
    post: op(
      "Mở lại việc đã hoàn thành",
      ref("Todo"),
      [idParam],
      "TodoRevisionInput",
    ),
  },
  "/todos/summary": {
    get: op("Tổng quan việc hôm nay và quá hạn", ref("TodoSummary")),
  },
  "/todos/stats": {
    get: op("Số việc đã làm và chưa làm theo ngày", ref("TodoStats"), [
      {
        name: "days",
        in: "query",
        schema: { type: "integer", enum: [7, 30, 90], default: 30 },
      },
    ]),
  },
};
