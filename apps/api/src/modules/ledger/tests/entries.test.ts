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
  await mongoose.connection.collection("users").insertMany(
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
import { createLedgerRouter } from "..";
import { LedgerWallet, LedgerEntry, LedgerCategory } from "../models";
import { seedLedgerCategories } from "../seed";
const api = request(
  express().use(express.json(), createLedgerRouter(), errorHandler),
);
const path = "/ledger/entries";
let categoryId: string, second: string, income: string;
beforeAll(async () => {
  await Promise.all([
    LedgerCategory.init(),
    LedgerEntry.init(),
    LedgerWallet.init(),
  ]);
  await seedLedgerCategories();
  [categoryId, second, income] = await Promise.all(
    ["food", "health", "salary"].map(async (systemKey) =>
      String((await LedgerCategory.findOne({ systemKey }))!._id),
    ),
  );
});
beforeEach(async () => {
  await LedgerEntry.deleteMany({});
  await LedgerWallet.deleteMany({});
});
const post = () =>
  api
    .post(path)
    .set("actor", userId)
    .send({ type: "expense", amount: 45000, categoryId, date: "2026-01-01" })
    .expect(201);
const summary = async () =>
  (
    await api
      .get("/ledger/summary?month=2026-01")
      .set("actor", userId)
      .expect(200)
  ).body;
test("switching a large expense to income checks the final wallet balance", async () => {
  const amount = Number.MAX_SAFE_INTEGER;
  const { body } = await api
    .post(path)
    .set("actor", userId)
    .send({ type: "expense", categoryId, amount, date: "2026-01-01" })
    .expect(201);
  await api
    .patch(path + "/" + body.id)
    .set("actor", userId)
    .send({ type: "income", categoryId: income })
    .expect(200);
  expect(await LedgerWallet.findOne()).toMatchObject({
    balance: amount,
    revision: 2,
  });
  await api
    .post(path)
    .set("actor", userId)
    .send({ type: "income", categoryId: income, amount: 1, date: "2026-01-01" })
    .expect(422);
  expect(await LedgerEntry.countDocuments()).toBe(1);
  expect(await LedgerWallet.findOne()).toMatchObject({
    balance: amount,
    revision: 2,
  });
});
test("renaming and replacing a category preserve empty and explicit notes", async () => {
  const categories = "/ledger/categories";
  const {
    body: { id },
  } = await api
    .post(categories)
    .set("actor", userId)
    .send({ type: "expense", name: "Tea" })
    .expect(201);
  for (const note of ["", "Coffee"]) {
    await api
      .post(path)
      .set("actor", userId)
      .send({
        type: "expense",
        categoryId: id,
        amount: 1,
        date: "2026-01-01",
        note,
      })
      .expect(201);
  }
  const notes = async () =>
    (await api.get(path).set("actor", userId).expect(200)).body.items
      .map((e: { note: string }) => e.note)
      .sort();
  await api
    .patch(categories + "/" + id)
    .set("actor", userId)
    .send({ name: "Drinks" })
    .expect(200);
  expect(await notes()).toEqual(["", "Coffee"]);
  await api
    .delete(categories + "/" + id)
    .set("actor", userId)
    .send({ replacementId: categoryId })
    .expect(204);
  expect(await notes()).toEqual(["", "Coffee"]);
});
test("first expense, edit and delete", async () => {
  const { body } = await post(),
    url = path + "/" + body.id;
  expect(body.note).toBe("");
  expect(await summary()).toMatchObject({
    income: 0,
    expense: 45000,
    net: -45000,
  });
  await api.patch(url).set("actor", other).send({ amount: 1 }).expect(404);
  await api.delete(url).set("actor", other).expect(404);
  expect((await api.get(path).set("actor", other)).body.total).toBe(0);
  const patch = (data: object) =>
    api.patch(url).set("actor", userId).send(data);
  expect(
    (await patch({ categoryId: income }).expect(400)).body.error.code,
  ).toBe("CATEGORY_TYPE_MISMATCH");
  expect(
    (await patch({ amount: 60000, categoryId: second }).expect(200)).body.note,
  ).toBe("");
  expect((await LedgerWallet.findOne())!.balance).toBe(-60000);
  expect((await patch({ note: "Cafe" })).body.note).toBe("Cafe");
  expect((await patch({ categoryId })).body.note).toBe("Cafe");
  expect((await patch({ note: "" })).body.note).toBe("");
  await api.delete(url).set("actor", userId).expect(204);
  expect((await LedgerWallet.findOne())!.balance).toBe(0);
  expect((await summary()).byCategory).toEqual([]);
});
test("concurrent expenses", async () => {
  await Promise.all([post(), post()]);
  expect(await LedgerWallet.countDocuments()).toBe(1);
  expect(await LedgerWallet.findOne()).toMatchObject({
    balance: -90000,
    revision: 2,
  });
});
test("legacy rows at local midnight, literal search and archived wallet", async () => {
  const w = await LedgerWallet.create({
    userId,
    archived: true,
    name: "old",
    type: "cash",
  });
  const rows = await LedgerEntry.insertMany(
    ["transaction", "transfer", "opening", "transaction"].map((kind, i) => ({
      userId,
      walletId: w._id,
      kind,
      type: "expense",
      amount: 10,
      date: new Date("2025-12-31T17:30Z"),
      categoryId,
      description: i ? "axb" : "Coffee",
      notes: i ? "" : "A.B",
    })),
  );
  const list = async (search: string) =>
    (
      await api
        .get(path)
        .query({ month: "2026-01", search, type: "expense", categoryId })
        .set("actor", userId)
        .expect(200)
    ).body;
  expect((await list("")).total).toBe(2);
  expect((await list("COFF")).total).toBe(1);
  expect((await list(" coffee ")).total).toBe(1);
  await api
    .get(path)
    .query({ search: "x".repeat(101) })
    .set("actor", userId)
    .expect(400);
  expect((await list("a.b")).items).toEqual([
    expect.objectContaining({ date: "2026-01-01", note: "Coffee — A.B" }),
  ]);
  expect((await summary()).expense).toBe(20);
  for (const row of rows.slice(1, 3)) {
    await api
      .patch(path + "/" + row.id)
      .set("actor", userId)
      .send({ amount: 3 })
      .expect(404);
    await api
      .delete(path + "/" + row.id)
      .set("actor", userId)
      .expect(404);
  }
  expect(
    (
      await api
        .patch(path + "/" + rows[0].id)
        .set("actor", userId)
        .send({ amount: 25 })
        .expect(200)
    ).body.note,
  ).toBe("Coffee — A.B");
  expect(await LedgerWallet.findById(w.id)).toMatchObject({
    allowNegative: true,
    balance: -15,
    archived: true,
  });
});
