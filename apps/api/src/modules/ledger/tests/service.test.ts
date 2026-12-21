import type { ClientSession } from "mongoose";
import { TransactionRunner } from "../../../core/transactions";
const transactions: TransactionRunner = {
  run: (work) => work({} as ClientSession),
};
const users = {
  read: async () => ({ name: "Test", id: "u", timezone: "Asia/Ho_Chi_Minh" }),
  lock: jest.fn(),
};
const clock = { now: () => new Date("2025-12-31T17:30Z") };
import { LedgerService } from "../ledger.service";
test("summary uses injected local month and sorts totals", async () => {
  const rows = async () => [
    { amount: 5, type: "expense" as const, categoryId: "x", date: clock.now() },
    { amount: 9, type: "income" as const, categoryId: "y", date: clock.now() },
  ];
  const service = new LedgerService(
    {
      rows,
      find: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      page: jest.fn(),
    },
    { list: async () => [] },
    { getOrCreate: jest.fn(), adjust: jest.fn() },
    users,
    transactions,
    clock,
  );
  expect(await service.summary("u", {})).toMatchObject({
    month: "2026-01",
    net: 4,
    byCategory: [{ amount: 9 }, { amount: 5 }],
  });
});
