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
const type = { ...text, enum: ["income", "expense"] };
const month = { ...text, pattern: "^[0-9]{4}-(0[1-9]|1[0-2])$" };
const monthQuery = { name: "month", in: "query", schema: month };
const name = { ...text, minLength: 1, maxLength: 60 };
const icon = { ...text, minLength: 1 };
const categoryFields = { name, type, icon };
const category = object({
  id,
  ...categoryFields,
  isSystem: { type: "boolean" },
});
const entryFields = {
  type,
  amount,
  categoryId: id,
  date,
  note: { ...text, maxLength: 1200 },
};
const entry = object({
  id,
  ...entryFields,
  categoryName: text,
  categoryIcon: text,
});
const summary = object({
  month,
  income: integer,
  expense: integer,
  net: integer,
  byCategory: {
    type: "array",
    items: object({ categoryId: id, name, icon, type, amount }),
  },
});
export const ledgerPaths = {
  "/ledger/categories": {
    get: {
      summary: "Danh sách danh mục",
      security,
      responses: {
        "200": {
          description: "Danh sách danh mục",
          ...json(object({ items: { type: "array", items: category } })),
        },
      },
    },
    post: {
      summary: "Tạo danh mục",
      security,
      requestBody: {
        required: true,
        ...json(object(categoryFields, ["name", "type"])),
      },
      responses: { "201": { description: "Tạo danh mục", ...json(category) } },
    },
  },
  "/ledger/categories/{id}": {
    patch: {
      summary: "Sửa danh mục",
      security,
      parameters: [pathId],
      requestBody: { required: true, ...json(object({ name, icon }, [])) },
      responses: { "200": { description: "Sửa danh mục", ...json(category) } },
    },
    delete: {
      summary: "Xóa danh mục và chuyển giao dịch",
      security,
      parameters: [pathId],
      requestBody: {
        required: false,
        ...json(object({ replacementId: id }, [])),
      },
      responses: { "204": { description: "Xóa danh mục và chuyển giao dịch" } },
    },
  },
  "/ledger/entries": {
    get: {
      summary: "Danh sách thu chi",
      security,
      parameters: [
        monthQuery,
        { name: "type", in: "query", schema: type },
        { name: "categoryId", in: "query", schema: id },
        { name: "search", in: "query", schema: text },
        ...pagination,
      ],
      responses: {
        "200": { description: "Danh sách thu chi", ...json(page(entry)) },
      },
    },
    post: {
      summary: "Ghi thu chi",
      security,
      requestBody: {
        required: true,
        ...json(object(entryFields, ["type", "amount", "date", "categoryId"])),
      },
      responses: { "201": { description: "Ghi thu chi", ...json(entry) } },
    },
  },
  "/ledger/entries/{id}": {
    patch: {
      summary: "Sửa khoản",
      security,
      parameters: [pathId],
      requestBody: { required: true, ...json(object(entryFields, [])) },
      responses: { "200": { description: "Sửa khoản", ...json(entry) } },
    },
    delete: {
      summary: "Xóa khoản",
      security,
      parameters: [pathId],
      responses: { "204": { description: "Xóa khoản" } },
    },
  },
  "/ledger/summary": {
    get: {
      summary: "Tổng kết tháng",
      security,
      parameters: [monthQuery],
      responses: { "200": { description: "Tổng kết tháng", ...json(summary) } },
    },
  },
};
