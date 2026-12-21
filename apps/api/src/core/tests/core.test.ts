import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { User } from "../../modules/users/model";
import { mongoTransactions } from "../transactions";
import { mongoUserAccess } from "../users";
import { day, money, month, pagination } from "../schemas";
let replica: MongoMemoryReplSet;
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(replica.getUri());
  await User.init();
}, 180000);
afterAll(async () => {
  await mongoose.disconnect();
  await replica.stop();
});
beforeEach(() => User.deleteMany({}));
const createUser = () =>
  User.create({
    name: "Minh",
    email: "minh@example.test",
    passwordHash: "unused-test",
  });
describe("user access", () => {
  it("returns only the user context and locks without changing it", async () => {
    const user = await createUser(),
      id = user.id as string,
      expected = { id, name: "Minh", timezone: "Asia/Ho_Chi_Minh" };
    expect(
      await mongoTransactions.run((s) => mongoUserAccess.read(id, s)),
    ).toEqual(expected);
    expect(
      await mongoTransactions.run((s) => mongoUserAccess.lock(id, s)),
    ).toEqual(expected);
    expect((await User.findById(id))!.sessionRevision).toBe(1);
  });
  it("rejects unknown and deleted users", async () => {
    const user = await createUser();
    user.deletedAt = new Date();
    await user.save();
    for (const id of [
      user.id as string,
      new mongoose.Types.ObjectId().toString(),
    ])
      for (const access of [mongoUserAccess.read, mongoUserAccess.lock])
        await expect(
          mongoTransactions.run((s) => access(id, s)),
        ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
  it("rolls back every write when the work fails", async () => {
    const id = (await createUser()).id as string;
    await expect(
      mongoTransactions.run(async (s) => {
        await mongoUserAccess.lock(id, s);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    expect((await User.findById(id))!.sessionRevision).toBe(0);
  });
});
describe("shared schemas", () => {
  it("validates calendar values", () => {
    expect(day.safeParse("2028-02-29").success).toBe(true);
    expect(day.safeParse("2027-02-29").success).toBe(false);
    expect(month.safeParse("2026-12").success).toBe(true);
    for (const value of ["2026-13", "2026-00", "0000-01", "2026-1"])
      expect(month.safeParse(value).success).toBe(false);
  });
  it("accepts only positive integer money", () => {
    expect(money.safeParse(45000).success).toBe(true);
    for (const value of [0, -1, 1.5, "45000"])
      expect(money.safeParse(value).success).toBe(false);
  });
  it("applies pagination defaults and limits", () => {
    expect(pagination.parse({})).toEqual({ page: 1, limit: 20 });
    expect(pagination.parse({ page: "2", limit: "100" })).toEqual({
      page: 2,
      limit: 100,
    });
    expect(pagination.safeParse({ limit: 101 }).success).toBe(false);
  });
});
