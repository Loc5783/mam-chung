export const savingsPaths = {
  "/savings-goals": {
    get: {
      summary: "Danh sách mục tiêu",
      responses: { "200": { description: "Danh sách mục tiêu" } },
    },
    post: {
      summary: "Tạo mục tiêu",
      responses: { "201": { description: "Tạo mục tiêu" } },
    },
  },
  "/savings-goals/{id}": {
    patch: {
      summary: "Sửa mục tiêu",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "200": { description: "Sửa mục tiêu" } },
    },
    delete: {
      summary: "Xóa mục tiêu",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "204": { description: "Xóa mục tiêu" } },
    },
  },
  "/savings-goals/{id}/contributions": {
    get: {
      summary: "Lịch sử góp",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "200": { description: "Lịch sử góp" } },
    },
    post: {
      summary: "Góp tiền",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      responses: { "201": { description: "Góp tiền" } },
    },
  },
  "/savings-goals/{id}/contributions/{contributionId}": {
    delete: {
      summary: "Hoàn tác góp tiền",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
        {
          name: "contributionId",
          in: "path",
          required: true,
          schema: { type: "string" },
        },
      ],
      responses: { "200": { description: "Hoàn tác góp tiền" } },
    },
  },
};
