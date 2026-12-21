const security = [{ bearerAuth: [] }];
const text = { type: "string" };
const date = { type: "string", format: "date" };
const integer = { type: "integer" };
const amount = { ...integer, minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const id = { ...text, pattern: "^[a-fA-F0-9]{24}$" };
const pathId = { name: "id", in: "path", required: true, schema: id };
const pagination = [
  {
    name: "page",
    in: "query",
    schema: { ...integer, minimum: 1, maximum: 1000000, default: 1 },
  },
  {
    name: "limit",
    in: "query",
    schema: { ...integer, minimum: 1, maximum: 100, default: 20 },
  },
];
const object = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({
  type: "object",
  properties,
  additionalProperties: false,
  ...(required.length ? { required } : {}),
});
const json = (schema: object) => ({
  content: { "application/json": { schema } },
});
const page = (items: object) =>
  object({
    items: { type: "array", items },
    total: integer,
    page: integer,
    limit: integer,
  });
const goalFields = {
  name: { ...text, minLength: 1, maxLength: 100 },
  targetAmount: amount,
  deadline: { ...date, nullable: true },
  notes: text,
};
const goal = object({
  id,
  ...goalFields,
  savedAmount: integer,
  progress: { type: "number" },
});
const contributionFields = { amount, date, notes: text };
const contribution = object({ id, ...contributionFields });
export const savingsPaths = {
  "/savings-goals": {
    get: {
      summary: "Danh sách mục tiêu",
      security,
      responses: {
        "200": {
          description: "Danh sách mục tiêu",
          ...json(object({ items: { type: "array", items: goal } })),
        },
      },
    },
    post: {
      summary: "Tạo mục tiêu",
      security,
      requestBody: {
        required: true,
        ...json(object(goalFields, ["name", "targetAmount"])),
      },
      responses: { "201": { description: "Tạo mục tiêu", ...json(goal) } },
    },
  },
  "/savings-goals/{id}": {
    patch: {
      summary: "Sửa mục tiêu",
      security,
      parameters: [pathId],
      requestBody: { required: true, ...json(object(goalFields, [])) },
      responses: { "200": { description: "Sửa mục tiêu", ...json(goal) } },
    },
    delete: {
      summary: "Xóa mục tiêu",
      security,
      parameters: [pathId],
      responses: { "204": { description: "Xóa mục tiêu" } },
    },
  },
  "/savings-goals/{id}/contributions": {
    get: {
      summary: "Lịch sử góp",
      security,
      parameters: [pathId, ...pagination],
      responses: {
        "200": { description: "Lịch sử góp", ...json(page(contribution)) },
      },
    },
    post: {
      summary: "Góp tiền",
      security,
      parameters: [pathId],
      requestBody: {
        required: true,
        ...json(object(contributionFields, ["amount", "date"])),
      },
      responses: {
        "201": {
          description: "Góp tiền",
          ...json(object({ goal, contribution })),
        },
      },
    },
  },
  "/savings-goals/{id}/contributions/{contributionId}": {
    delete: {
      summary: "Hoàn tác góp tiền",
      security,
      parameters: [pathId, { ...pathId, name: "contributionId" }],
      responses: { "200": { description: "Hoàn tác góp tiền", ...json(goal) } },
    },
  },
};
