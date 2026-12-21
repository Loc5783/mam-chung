process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../../../app";
import { planningService } from "../../planning/service";
let replica: MongoMemoryReplSet;
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1 },
  });
  await mongoose.connect(replica.getUri());
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).init()));
}, 180000);
afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});
test("authenticated overview matches planning across a year boundary", async () => {
  const api = request(createApp());
  for (const path of ["ledger/entries", "savings-goals", "reports/overview"])
    await api.get("/api/" + path).expect(401);
  const {
    body: { accessToken, user },
  } = await api
    .post("/api/auth/register")
    .send({
      name: "Test Report",
      email: "report@example.test",
      password: "Workflow2026!",
    })
    .expect(201);
  const auth = "Bearer " + accessToken;
  await api.get("/api/savings-goals").set("Authorization", auth).expect(200);
  for (const type of ["income", "expense"]) {
    const {
      body: { id },
    } = await api
      .post("/api/ledger/categories")
      .set("Authorization", auth)
      .send({ type, name: type })
      .expect(201);
    for (const [date, amount] of [
      ["2025-12-31", 30],
      ["2026-01-01", 40],
      ["2026-02-01", 50],
    ])
      await api
        .post("/api/ledger/entries")
        .set("Authorization", auth)
        .send({ type, categoryId: id, date, amount })
        .expect(201);
  }
  for (const months of [6, 12]) {
    const query = { months, endMonth: "2026-01" };
    const legacy = await planningService.reports(user.id, query);
    const { body } = await api
      .get("/api/reports/overview")
      .set("Authorization", auth)
      .query(query)
      .expect(200);
    expect({ ...body, timezone: legacy.timezone }).toEqual(legacy);
    expect(body).not.toHaveProperty("timezone");
    expect(body.totalExpense).toBe(70);
    expect(body.comparison.expenseChange).toBe(33.3);
  }
});
