process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";
import mongoose, { Types } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import express, { RequestHandler } from "express";
import { errorHandler } from "../../../middlewares/errorHandler";
jest.mock("../../../middlewares/auth", () => ({
  auth: ((req, _res, next) => {
    req.user = { id: req.get("actor")!, family: "test", coupleId: null };
    next();
  }) as RequestHandler,
}));
const actor = new Types.ObjectId(),
  stranger = new Types.ObjectId(),
  userId = String(actor),
  other = String(stranger);
let replica: MongoMemoryReplSet;
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1 },
  });
  await mongoose.connect(replica.getUri());
  await mongoose.connection
    .collection("users")
    .insertMany(
      [actor, stranger].map((_id) => ({
        _id,
        email: String(_id) + "@example.com",
        securityVersion: 0,
        name: "Test",
        timezone: "Asia/Ho_Chi_Minh",
      })),
    );
}, 180000);
afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});
import { createSavingsRouter } from "..";
const api = request(
  express().use(express.json(), createSavingsRouter(), errorHandler),
);
const path = "/savings-goals";
test("goal lifecycle, private contribution history and undo", async () => {
  const input = { name: "Xe", targetAmount: 1000000, deadline: "2027-02-01" };
  const { body } = await api
    .post(path)
    .set("actor", userId)
    .send(input)
    .expect(201);
  expect(body).toMatchObject({ ...input, progress: 0, notes: "" });
  const url = path + "/" + body.id,
    history = url + "/contributions";
  expect(
    (
      await api
        .patch(url)
        .set("actor", userId)
        .send({ notes: "Test" })
        .expect(200)
    ).body,
  ).toMatchObject({ ...input, notes: "Test" });
  expect((await api.get(path).set("actor", userId)).body.items).toHaveLength(1);
  await api.patch(url).set("actor", other).send({ name: "X" }).expect(404);
  await api.get(history).set("actor", other).expect(404);
  const date = "2026-12-21";
  const contribute = (amount: number) =>
    api.post(history).set("actor", userId).send({ amount, date }).expect(201);
  const {
    body: { goal, contribution },
  } = await contribute(250000);
  expect(goal.progress).toBe(25);
  expect(contribution.date).toBe(date);
  expect(
    (await api.get(history).set("actor", userId).expect(200)).body,
  ).toEqual({ items: [contribution], page: 1, limit: 20, total: 1 });
  const undo = (id: string) =>
    api.delete(history + "/" + contribution.id).set("actor", id);
  await undo(other).expect(404);
  expect((await undo(userId).expect(200)).body.progress).toBe(0);
  await undo(userId).expect(404);
  expect((await contribute(1234567)).body.goal.progress).toBe(123.5);
  expect(
    await mongoose.connection.collection("transactions").countDocuments(),
  ).toBe(0);
  await api.delete(url).set("actor", other).expect(404);
  await api.delete(url).set("actor", userId).expect(204);
  await api.get(history).set("actor", userId).expect(404);
});
