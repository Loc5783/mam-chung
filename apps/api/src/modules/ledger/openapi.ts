export const ledgerPaths = {
  "/ledger/categories": {
    get: {
      summary: "Danh sách danh mục",
      responses: { "200": { description: "Danh sách danh mục" } },
    },
    post: {
      summary: "Tạo danh mục",
      responses: { "201": { description: "Tạo danh mục" } },
    },
  },
  "/ledger/categories/{id}": {
    patch: {
      summary: "Sửa danh mục",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "200": { description: "Sửa danh mục" } },
    },
    delete: {
      summary: "Xóa danh mục và chuyển giao dịch",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "204": { description: "Xóa danh mục và chuyển giao dịch" } },
    },
  },
  "/ledger/entries": {
    get: {
      summary: "Danh sách thu chi",
      responses: { "200": { description: "Danh sách thu chi" } },
    },
    post: {
      summary: "Ghi thu chi",
      responses: { "201": { description: "Ghi thu chi" } },
    },
  },
  "/ledger/entries/{id}": {
    patch: {
      summary: "Sửa khoản",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "200": { description: "Sửa khoản" } },
    },
    delete: {
      summary: "Xóa khoản",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "204": { description: "Xóa khoản" } },
    },
  },
  "/ledger/summary": {
    get: {
      summary: "Tổng kết tháng",
      responses: { "200": { description: "Tổng kết tháng" } },
    },
  },
};
