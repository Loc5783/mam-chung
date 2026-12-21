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
import { ReportService } from "../report.service";
import type { LedgerReader } from "../../ledger/types";
test.each([6, 12])("returns %i local months with zero gaps", async (months) => {
  const reader: LedgerReader = {
    rows: async () => [
      { type: "expense", categoryId: "lost", amount: 4, date: clock.now() },
    ],
    categoryNames: async () => new Map(),
  };
  const service = new ReportService(reader, users, transactions, clock);
  const result = await service.overview("u", months === 6 ? {} : { months });
  expect(result.months).toHaveLength(months);
  expect(result.months[0].month).toBe(months === 6 ? "2025-08" : "2025-02");
  expect(result.months.at(-2)).toEqual({
    month: "2025-12",
    income: 0,
    expense: 0,
    net: 0,
  });
  expect(result.months.at(-1)).toEqual({
    month: "2026-01",
    income: 0,
    expense: 4,
    net: -4,
  });
  expect(result.days).toHaveLength(31);
  expect(result.days[0]).toEqual({ date: "2026-01-01", income: 0, expense: 4 });
  expect(result.days[30]).toEqual({
    date: "2026-01-31",
    income: 0,
    expense: 0,
  });
  expect(result.categories[0].name).toBe("Khác");
  expect(result.comparison).toEqual({
    incomeChange: null,
    expenseChange: null,
  });
});
