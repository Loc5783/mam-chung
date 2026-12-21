const security = [{ bearerAuth: [] }];
const month = { type: "string", pattern: "^[0-9]{4}-(0[1-9]|1[0-2])$" };
const integer = { type: "integer" };
const change = { type: "number", nullable: true };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
});
const overview = object({
  endMonth: month,
  months: {
    type: "array",
    items: object({ month, income: integer, expense: integer, net: integer }),
  },
  days: {
    type: "array",
    items: object({
      date: { type: "string", format: "date" },
      income: integer,
      expense: integer,
    }),
  },
  categories: {
    type: "array",
    items: object({
      categoryId: { type: "string" },
      name: { type: "string" },
      amount: integer,
      months: { type: "array", items: integer },
    }),
  },
  totalIncome: integer,
  totalExpense: integer,
  comparison: object({ incomeChange: change, expenseChange: change }),
});
export const reportsPaths = {
  "/reports/overview": {
    get: {
      summary: "Báo cáo thu chi 6 hoặc 12 tháng",
      security,
      parameters: [
        {
          name: "months",
          in: "query",
          schema: { ...integer, enum: [6, 12], default: 6 },
        },
        { name: "endMonth", in: "query", schema: month },
      ],
      responses: {
        "200": {
          description: "Báo cáo thu chi 6 hoặc 12 tháng",
          content: { "application/json": { schema: overview } },
        },
      },
    },
  },
};
