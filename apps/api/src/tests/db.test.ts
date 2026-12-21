import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
test("khởi động hai lần giữ nguyên seed và index ví ẩn", async () => {
  const replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1 },
  });
  try {
    process.env.MONGODB_URI = replica.getUri();
    process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";
    const { connectDatabase } = await import("../config/db");
    for (let run = 0; run < 2; run++) {
      await connectDatabase();
      const db = mongoose.connection.db!;
      expect(await db.collection("categories").countDocuments()).toBe(12);
      expect(await db.collection("exercises").countDocuments()).toBe(11);
      expect(await db.collection("wallets").indexes()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            key: { userId: 1, systemKey: 1 },
            unique: true,
            partialFilterExpression: { systemKey: { $type: "string" } },
          }),
        ]),
      );
      expect((await db.listCollections().toArray()).map((c) => c.name)).toEqual(
        expect.arrayContaining([
          "users",
          "wallets",
          "categories",
          "transactions",
          "goals",
          "goalcontributions",
          "tasks",
          "exercises",
          "workout_sessions",
          "workout_sets",
          "body_metrics",
          "runs",
        ]),
      );
      await mongoose.disconnect();
    }
  } finally {
    await mongoose.disconnect();
    await replica.stop();
  }
}, 180000);
