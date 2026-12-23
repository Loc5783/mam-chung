process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";

import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { ZodError } from "zod";
import { createApp } from "../../../app";
import { env } from "../../../config/env";
import { Clock } from "../../../core/clock";
import { mongoTransactions } from "../../../core/transactions";
import { mongoUserAccess } from "../../../core/users";
import { AppError } from "../../../utils/AppError";
import { RefreshToken } from "../../auth/model";
import { MongoCategoryRepository } from "../../ledger/category.repository";
import { LedgerCategory } from "../../ledger/models";
import { User } from "../../users/model";
import { MascotService } from "../mascot.service";
import { ReaderInput, SentenceReader } from "../types";

class FakeReader implements SentenceReader {
  inputs: ReaderInput[] = [];
  names: string[] = [];
  reply: unknown[] = [];
  /** How many of the next reads throw. */
  fails = 0;
  async read(input: ReaderInput) {
    this.inputs.push(input);
    if (this.fails > 0) {
      this.fails--;
      throw new AppError(503, "AI_BUSY", "Claude đang bận.");
    }
    return this.reply;
  }
  async icons(name: string) {
    this.names.push(name);
    return this.reply;
  }
}

let replica: MongoMemoryReplSet;
let userA: string;
let tokenA: string;
let foodA: string;
let coffeeA: string;
let salaryA: string;
let reader: FakeReader;
let service: MascotService;
// 01:00 on 22/12 in Asia/Ho_Chi_Minh, still 21/12 in UTC.
let currentNow = new Date("2026-12-21T18:00:00.000Z");
const clock: Clock = { now: () => currentNow };
const models = [User, RefreshToken, LedgerCategory];

const signToken = (userId: string, family: string) =>
  jwt.sign({ version: 0, family }, env.JWT_SECRET, {
    subject: userId,
    issuer: "mam-chung",
    audience: "mam-chung-web",
    expiresIn: "15m",
  });

async function category(
  userId: string | null,
  type: "income" | "expense",
  name: string,
) {
  const [doc] = await LedgerCategory.create([
    { userId, type, name, nameKey: name.toLowerCase() },
  ]);
  return String(doc._id);
}

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(replica.getUri());
  for (const m of models) await m.init();
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

beforeEach(async () => {
  currentNow = new Date("2026-12-21T18:00:00.000Z");
  for (const m of models) await m.collection.deleteMany({});
  const [a, b] = await User.create([
    {
      name: "Minh",
      email: "minh@mascot.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      name: "Lan",
      email: "lan@mascot.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
  ]);
  userA = a.id as string;
  foodA = await category(userA, "expense", "Ăn uống");
  coffeeA = await category(userA, "expense", "Cà phê");
  salaryA = await category(userA, "income", "Lương");
  await category(null, "expense", "Ăn uống");
  await category(b.id as string, "expense", "Riêng");
  await RefreshToken.create({
    userId: userA,
    tokenHash: "a".repeat(64),
    family: "fa",
    securityVersion: 0,
    expiresAt: new Date(Date.now() + 86400000),
  });
  tokenA = signToken(userA, "fa");
  reader = new FakeReader();
  service = new MascotService(
    reader,
    new MongoCategoryRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
});

describe("Bé Mầm ghi hộ", () => {
  it("gửi câu đã cắt khoảng trắng, ngày hôm nay theo múi giờ và tên danh mục", async () => {
    await service.parse(userA, { text: "  ăn trưa 45k  " });
    expect(reader.inputs).toEqual([
      {
        text: "ăn trưa 45k",
        today: "2026-12-22",
        expense: ["Ăn uống", "Cà phê"],
        income: ["Lương"],
      },
    ]);
  });

  it("đổi tên danh mục thành mã và giữ các mục hợp lệ", async () => {
    reader.reply = [
      {
        kind: "expense",
        amount: 45000,
        category: "Ăn uống",
        date: "2026-12-22",
        note: " ăn trưa ",
      },
      {
        kind: "income",
        amount: 10000000,
        category: "Lương",
        date: "2026-12-21",
        note: null,
      },
      {
        kind: "todo",
        title: " Mua sữa ",
        deadline: "2026-12-23",
        important: false,
      },
      { kind: "weight", kg: 68.5, date: "2026-12-22" },
    ];
    expect((await service.parse(userA, { text: "x" })).items).toEqual([
      {
        kind: "expense",
        amount: 45000,
        categoryId: foodA,
        date: "2026-12-22",
        note: "ăn trưa",
      },
      {
        kind: "income",
        amount: 10000000,
        categoryId: salaryA,
        date: "2026-12-21",
        note: "",
      },
      {
        kind: "todo",
        title: "Mua sữa",
        deadline: "2026-12-23",
        important: false,
      },
      { kind: "weight", kg: 68.5, date: "2026-12-22" },
    ]);
  });

  it("bỏ mục sai, ngày sai thành hôm nay, hạn sai thành không hạn", async () => {
    const money = (kind: string, amount: number, category: string) => ({
      kind,
      amount,
      category,
      date: "2026-12-22",
      note: null,
    });
    reader.reply = [
      money("expense", 30000, "Xăng"),
      money("income", 30000, "Ăn uống"),
      money("expense", 0, "Cà phê"),
      money("expense", 1.5, "Cà phê"),
      { kind: "weight", kg: 0, date: "2026-12-22" },
      { kind: "weight", kg: 600, date: "2026-12-22" },
      { kind: "todo", title: "   ", deadline: null, important: false },
      {
        kind: "todo",
        title: "a".repeat(201),
        deadline: null,
        important: false,
      },
      { kind: "run", km: 5 },
      "x",
      {
        kind: "expense",
        amount: 20000,
        category: "Cà phê",
        date: "2026-02-30",
        note: "cà phê",
      },
      { kind: "todo", title: "Gọi mẹ", deadline: "mai", important: true },
    ];
    expect((await service.parse(userA, { text: "x" })).items).toEqual([
      {
        kind: "expense",
        amount: 20000,
        categoryId: coffeeA,
        date: "2026-12-22",
        note: "cà phê",
      },
      { kind: "todo", title: "Gọi mẹ", deadline: null, important: true },
    ]);
  });

  it("mỗi ngày ghi hộ tối đa 30 lần, lần Claude lỗi không bị tính, sang ngày mới được ghi lại", async () => {
    reader.fails = 1;
    await expect(service.parse(userA, { text: "x" })).rejects.toMatchObject({
      code: "AI_BUSY",
    });
    for (let i = 0; i < 30; i++) await service.parse(userA, { text: "x" });
    await expect(service.parse(userA, { text: "x" })).rejects.toMatchObject({
      status: 429,
      code: "AI_DAILY_LIMIT",
      message: "Hôm nay bạn đã nhờ Bé Mầm 30 lần rồi. Mai mình làm tiếp nhé.",
    });
    expect(reader.inputs).toHaveLength(31);
    currentNow = new Date("2026-12-22T18:00:00.000Z");
    await expect(service.parse(userA, { text: "x" })).resolves.toEqual({
      items: [],
    });
  });

  it("gợi ý biểu tượng: chỉ giữ emoji, không trùng, nhiều nhất 6", async () => {
    reader.reply = [
      "🐝",
      "🍯",
      "🐝",
      "ong",
      "🐝🍯",
      7,
      "",
      "<svg>",
      "🇻🇳",
      " 🌸 ",
      "❤️",
      "👨‍👩‍👧",
      "🧋",
      "🐶",
    ];
    expect(await service.icons(userA, { name: "  Nuôi ong " })).toEqual({
      icons: ["🐝", "🍯", "🌸", "❤️", "👨‍👩‍👧", "🧋"],
    });
    expect(reader.names).toEqual(["Nuôi ong"]);
  });

  it("gợi ý biểu tượng tính chung vào 30 lần mỗi ngày", async () => {
    for (let i = 0; i < 30; i++) await service.icons(userA, { name: "Ong" });
    await expect(service.parse(userA, { text: "x" })).rejects.toMatchObject({
      code: "AI_DAILY_LIMIT",
    });
    await expect(service.icons(userA, { name: "Ong" })).rejects.toMatchObject({
      code: "AI_DAILY_LIMIT",
    });
    expect(reader.names).toHaveLength(30);
  });

  it("tên danh mục rỗng hoặc quá 60 ký tự thì không gọi AI", async () => {
    for (const name of ["  ", "a".repeat(61)])
      await expect(service.icons(userA, { name })).rejects.toBeInstanceOf(
        ZodError,
      );
    expect(reader.names).toHaveLength(0);
  });

  it("đường gợi ý biểu tượng cần đăng nhập", async () => {
    const reply = await request(createApp())
      .post("/api/mascot/icons")
      .send({ name: "Ong" });
    expect(reply.status).toBe(401);
  });

  it("câu rỗng hoặc dài quá 500 ký tự bị từ chối và không gọi Claude", async () => {
    await expect(service.parse(userA, { text: "   " })).rejects.toBeInstanceOf(
      ZodError,
    );
    await expect(
      service.parse(userA, { text: "a".repeat(501) }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(reader.inputs).toHaveLength(0);
  });

  it("đường ghi hộ cần đăng nhập và kiểm tra câu", async () => {
    const app = createApp();
    const anonymous = await request(app)
      .post("/api/mascot/parse")
      .send({ text: "x" });
    expect(anonymous.status).toBe(401);
    const bad = await request(app)
      .post("/api/mascot/parse")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ text: "" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");
  });
});
