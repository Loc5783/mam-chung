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
import { createLedgerRouter, walletProvider } from "..";
import { LedgerWallet, LedgerEntry, LedgerCategory } from "../models";
import { seedLedgerCategories } from "../seed";
import { mongoTransactions } from "../../../core/transactions";
import { mongoUserAccess } from "../../../core/users";
const api = request(
  express().use(express.json(), createLedgerRouter(), errorHandler),
);
const path = "/ledger/categories";
beforeAll(async () => {
  await Promise.all([
    LedgerCategory.init(),
    LedgerEntry.init(),
    LedgerWallet.init(),
  ]);
  await seedLedgerCategories();
});
test("categories and transaction replacement", async () => {
  const {
    body: { items },
  } = await api.get(path).set("actor", userId).expect(200);
  expect(items).toHaveLength(12);
  const system = items.find((c: { type: string }) => c.type === "expense");
  await api
    .patch(path + "/" + system.id)
    .set("actor", userId)
    .send({ name: "X" })
    .expect(403);
  const create = (name: string) =>
    api.post(path).set("actor", userId).send({ name, type: "expense" });
  const {
    body: { id },
  } = await create("Cafe").expect(201);
  expect((await create("CAFE").expect(409)).body.error.code).toBe(
    "CATEGORY_EXISTS",
  );
  const url = path + "/" + id;
  await api.patch(url).set("actor", other).send({ name: "X" }).expect(404);
  await api.patch(url).set("actor", userId).send({ name: "Tea" }).expect(200);
  const row = await LedgerEntry.create({
    userId,
    walletId: new Types.ObjectId(),
    categoryId: id,
    type: "expense",
    description: "Tea",
    date: new Date(),
    amount: 10,
  });
  expect(
    (await api.delete(url).set("actor", userId).expect(400)).body.error.code,
  ).toBe("REPLACEMENT_REQUIRED");
  await api
    .delete(url)
    .set("actor", userId)
    .send({ replacementId: system.id })
    .expect(204);
  expect(String((await LedgerEntry.findById(row._id))!.categoryId)).toBe(
    system.id,
  );
  await api.delete(url).set("actor", userId).expect(404);
});
test("parallel initial writes share a negative-enabled wallet", async () => {
  const write = () =>
    mongoTransactions.run(async (s) => {
      await mongoUserAccess.lock(userId, s);
      const wallet = await walletProvider.getOrCreate(userId, s);
      await LedgerEntry.create(
        [
          {
            userId,
            walletId: wallet.id,
            type: "expense",
            description: "Test",
            date: new Date(),
            amount: 1,
          },
        ],
        { session: s },
      );
      return wallet;
    });
  const [a, b] = await Promise.all([write(), write()]);
  expect(a.id).toBe(b.id);
  expect(a.allowNegative).toBe(true);
  expect(await LedgerWallet.countDocuments({ userId })).toBe(1);
});
