import type { ClientSession as Session } from "mongoose";
import { LedgerEntry } from "./models";
import {
  EntryData,
  EntryFilter,
  EntryRepository,
  LedgerReader,
  CategoryRepository,
  StoredEntry,
} from "./types";
const active = (userId: string) => ({
  userId,
  deletedAt: null,
  kind: "transaction",
});
function stored(row: InstanceType<typeof LedgerEntry>): StoredEntry {
  return {
    id: String(row._id),
    walletId: String(row.walletId),
    type: row.type,
    amount: row.amount,
    date: row.date,
    categoryId: String(row.categoryId),
    description: row.description,
    notes: row.notes ?? "",
  };
}
export class MongoEntryRepository implements EntryRepository {
  async rows(user: string, start: Date, end: Date, s: Session) {
    const rows = await LedgerEntry.find(
      { ...active(user), date: { $gte: start, $lt: end } },
      "type amount date categoryId",
    )
      .session(s)
      .lean();
    return rows.map(({ type, amount, date, categoryId }) => ({
      type,
      amount,
      date,
      categoryId: String(categoryId),
    }));
  }
  async page(
    user: string,
    { page, limit, range, type, categoryId, search }: EntryFilter,
    s: Session,
  ) {
    const pattern = search
      ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
      : undefined;
    const filter = {
      ...active(user),
      ...(range && { date: { $gte: range.start, $lt: range.end } }),
      ...(type && { type }),
      ...(categoryId && { categoryId }),
      ...(pattern && { $or: [{ description: pattern }, { notes: pattern }] }),
    };
    const total = await LedgerEntry.countDocuments(filter).session(s);
    const rows = await LedgerEntry.find(filter)
      .session(s)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    return { total, items: rows.map(stored) };
  }
  async find(user: string, id: string, s: Session) {
    const row = await LedgerEntry.findOne({ ...active(user), _id: id }).session(
      s,
    );
    return row && stored(row);
  }
  async save(userId: string, id: string | null, data: EntryData, s: Session) {
    if (id)
      await LedgerEntry.updateOne(
        { ...active(userId), _id: id },
        { $set: data },
        { session: s },
      );
    else
      id = String(
        (await new LedgerEntry({ ...data, userId }).save({ session: s }))._id,
      );
    return { ...data, id };
  }
  async remove(user: string, id: string, s: Session) {
    await LedgerEntry.updateOne(
      { ...active(user), _id: id },
      { $set: { deletedAt: new Date() } },
      { session: s },
    );
  }
}
export class MongoLedgerReader implements LedgerReader {
  constructor(
    private readonly entries: Pick<EntryRepository, "rows">,
    private readonly categories: Pick<CategoryRepository, "list">,
  ) {}
  rows(user: string, start: Date, end: Date, s: Session) {
    return this.entries.rows(user, start, end, s);
  }
  async categoryNames(user: string, s: Session) {
    return new Map(
      (await this.categories.list(user, s)).map((c) => [c.id, c.name]),
    );
  }
}
