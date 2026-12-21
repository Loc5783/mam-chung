import { UserAccess } from "../../core/users";
import { TransactionRunner } from "../../core/transactions";
import { AppError } from "../../utils/AppError";
import { objectId } from "../../core/schemas";
import * as schema from "./schemas";
import { addMoney } from "../../utils/money";
import { parseFinancialDate } from "../../utils/dates";
import { dayInZone } from "../../utils/calendar";
import {
  SavingsRepository,
  StoredGoal,
  SavingsGoal,
  Payment,
  Contribution,
} from "./types";
function present(g: StoredGoal): SavingsGoal {
  return {
    ...g,
    progress: Math.round((g.savedAmount / g.targetAmount) * 1000) / 10,
  };
}
function contribution(p: Payment, zone: string): Contribution {
  return { ...p, date: dayInZone(p.date, zone) };
}
function required<T>(value: T | null): T {
  if (value === null)
    throw new AppError(
      404,
      "NOT_FOUND",
      "Không tìm thấy mục tiêu hoặc khoản góp.",
    );
  return value;
}
export class SavingsService {
  constructor(
    private readonly repo: SavingsRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
  ) {}
  list(user: string) {
    return this.transactions.run(async (s) => {
      await this.users.read(user, s);
      return { items: (await this.repo.list(user, s)).map(present) };
    });
  }
  create(user: string, raw: unknown) {
    const input = schema.goal.parse(raw);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      return present(
        await this.repo.create(
          user,
          {
            ...input,
            deadline: input.deadline ?? null,
            notes: input.notes ?? "",
            savedAmount: 0,
          },
          s,
        ),
      );
    });
  }
  update(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      patch = schema.goal.partial().parse(raw);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      required(await this.repo.find(user, id, s));
      return present(await this.repo.update(user, id, patch, s));
    });
  }
  remove(user: string, key: unknown) {
    const id = objectId.parse(key);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      required(await this.repo.find(user, id, s));
      await this.repo.remove(user, id, s);
    });
  }
  contribute(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      { amount, date, notes } = schema.contribution.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.lock(user, s);
      const g = required(await this.repo.find(user, id, s));
      const savedAmount = addMoney(g.savedAmount, amount);
      const row = await this.repo.add(
        user,
        id,
        {
          amount,
          date: parseFinancialDate(date, timezone),
          notes: notes ?? "",
        },
        s,
      );
      return {
        goal: present(await this.repo.update(user, id, { savedAmount }, s)),
        contribution: contribution(row, timezone),
      };
    });
  }
  contributions(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      { page, limit } = schema.query.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.read(user, s);
      required(await this.repo.find(user, id, s));
      const { items, total } = await this.repo.history(
        user,
        id,
        page,
        limit,
        s,
      );
      return {
        items: items.map((row) => contribution(row, timezone)),
        total,
        page,
        limit,
      };
    });
  }
  undoContribution(user: string, key: unknown, contributionKey: unknown) {
    const id = objectId.parse(key),
      payment = objectId.parse(contributionKey);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      const g = required(await this.repo.find(user, id, s));
      const amount = required(await this.repo.undo(user, id, payment, s));
      return present(
        await this.repo.update(
          user,
          id,
          { savedAmount: addMoney(g.savedAmount, -amount) },
          s,
        ),
      );
    });
  }
}
