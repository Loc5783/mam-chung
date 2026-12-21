import { savingsPaths } from "../openapi";
test("documents authentication and JSON for each savings operation", () => {
  for (const path of Object.values(savingsPaths)) {
    for (const [method, operation] of Object.entries(path)) {
      expect(operation).toHaveProperty("security", [{ bearerAuth: [] }]);
      if (method === "post" || method === "patch")
        expect(operation).toHaveProperty([
          "requestBody",
          "content",
          "application/json",
          "schema",
          "properties",
        ]);
      if (!("204" in operation.responses))
        expect(Object.values(operation.responses)[0]).toHaveProperty([
          "content",
          "application/json",
          "schema",
        ]);
    }
  }
});
