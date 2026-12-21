import { UserAccess } from "../../core/users";
import { TransactionRunner } from "../../core/transactions";
import { AppError } from "../../utils/AppError";
import { objectId } from "../../core/schemas";
import * as schema from "./schemas";
import { Clock } from "../../core/clock";
import { dayInZone, monthRange, todayInZone } from "../../utils/calendar";
import { parseFinancialDate } from "../../utils/dates";
import { addMoney, moneyEffect } from "../../utils/money";
import { requireCategory } from "./category.service";
import {
  Category,
  CategoryRepository,
  Entry,
  EntryRepository,
  StoredEntry,
  WalletAccess,
  LedgerRow,
} from "./types";
function present(
  row: StoredEntry,
  c: Category | undefined,
  zone: string,
): Entry {
  const { id, type, amount, date, categoryId, description, notes } = row;
  return {
    id,
    type,
    amount,
    date: dayInZone(date, zone),
    categoryId,
    categoryName: c?.name ?? "Khác",
    categoryIcon: c?.icon ?? "Ellipsis",
    note: notes
      ? description + " — " + notes
      : description === c?.name
        ? ""
        : description,
  };
}
function check(c: Category, type: string) {
  if (c.type !== type)
    throw new AppError(
      400,
      "CATEGORY_TYPE_MISMATCH",
      "Loại danh mục không khớp.",
    );
}
function existing(row: StoredEntry | null) {
  if (!row)
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy khoản thu chi.");
  return row;
}
export class LedgerService {
  constructor(
    private readonly entries: EntryRepository,
    private readonly categories: Pick<CategoryRepository, "list">,
    private readonly wallets: WalletAccess,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
    private readonly clock: Clock,
  ) {}
  list(user: string, raw: unknown) {
    const { month, ...query } = schema.query.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.read(user, s);
      const categories = await this.categories.list(user, s);
      if (query.categoryId) requireCategory(categories, query.categoryId);
      const { items, total } = await this.entries.page(
        user,
        { ...query, range: month ? monthRange(month, timezone) : undefined },
        s,
      );
      return {
        items: items.map((row) =>
          present(
            row,
            categories.find((c) => c.id === row.categoryId),
            timezone,
          ),
        ),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }
  create(user: string, raw: unknown) {
    const { type, amount, date, categoryId, note } = schema.entry.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.lock(user, s);
      const category = requireCategory(
        await this.categories.list(user, s),
        categoryId,
      );
      check(category, type);
      const wallet = await this.wallets.getOrCreate(user, s);
      await this.wallets.adjust(user, wallet.id, moneyEffect(type, amount), s);
      return present(
        await this.entries.save(
          user,
          null,
          {
            type,
            amount,
            categoryId,
            walletId: wallet.id,
            date: parseFinancialDate(date, timezone),
            description: note || category.name,
            notes: "",
          },
          s,
        ),
        category,
        timezone,
      );
    });
  }
  update(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      patch = schema.entry.partial().parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.lock(user, s);
      const old = existing(await this.entries.find(user, id, s));
      const categories = await this.categories.list(user, s);
      const type = patch.type ?? old.type,
        amount = patch.amount ?? old.amount,
        categoryId = patch.categoryId ?? old.categoryId;
      const category = requireCategory(categories, categoryId);
      check(category, type);
      const previous = categories.find((c) => c.id === old.categoryId);
      const keep = patch.note === undefined;
      const description = keep
        ? old.notes || old.description !== previous?.name
          ? old.description
          : category.name
        : patch.note || category.name;
      await this.wallets.adjust(
        user,
        old.walletId,
        addMoney(moneyEffect(type, amount), -moneyEffect(old.type, old.amount)),
        s,
      );
      const row = await this.entries.save(
        user,
        id,
        {
          type,
          amount,
          categoryId,
          walletId: old.walletId,
          date: patch.date
            ? parseFinancialDate(patch.date, timezone)
            : old.date,
          description,
          notes: keep ? old.notes : "",
        },
        s,
      );
      return present(row, category, timezone);
    });
  }
  remove(user: string, key: unknown) {
    const id = objectId.parse(key);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      const old = existing(await this.entries.find(user, id, s));
      await this.wallets.adjust(
        user,
        old.walletId,
        -moneyEffect(old.type, old.amount),
        s,
      );
      await this.entries.remove(user, id, s);
    });
  }
  summary(user: string, raw: unknown) {
    const query = schema.summary.parse(raw);
    return this.transactions.run(async (s) => {
      const { timezone } = await this.users.read(user, s);
      const month =
        query.month ?? todayInZone(this.clock.now(), timezone).slice(0, 7);
      const { start, end } = monthRange(month, timezone);
      const rows = await this.entries.rows(user, start, end, s);
      const categories = await this.categories.list(user, s);
      const totals = { income: 0, expense: 0 };
      const groups = new Map<
        string,
        Omit<LedgerRow, "date"> & { name: string; icon: string }
      >();
      for (const { categoryId, type, amount } of rows) {
        totals[type] = addMoney(totals[type], amount);
        const group = groups.get(categoryId);
        if (group) group.amount = addMoney(group.amount, amount);
        else {
          const c = categories.find((item) => item.id === categoryId);
          groups.set(categoryId, {
            categoryId,
            type,
            amount,
            name: c?.name ?? "Khác",
            icon: c?.icon ?? "Ellipsis",
          });
        }
      }
      return {
        month,
        ...totals,
        net: addMoney(totals.income, -totals.expense),
        byCategory: [...groups.values()].sort((a, b) => b.amount - a.amount),
      };
    });
  }
}
