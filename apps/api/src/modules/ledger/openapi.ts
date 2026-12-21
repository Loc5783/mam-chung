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
};
