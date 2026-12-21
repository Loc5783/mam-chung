import type { ClientSession as Session } from "mongoose";
import { LedgerCategory, LedgerEntry } from "./models";
import { Category, CategoryData, CategoryRepository } from "./types";
const active = (userId: string, categoryId: string) => ({
  userId,
  categoryId,
  deletedAt: null,
  kind: "transaction",
});
export class MongoCategoryRepository implements CategoryRepository {
  async list(userId: string, s: Session) {
    return (
      await LedgerCategory.find({
        userId: { $in: [null, userId] },
        deletedAt: null,
      })
        .sort({ type: 1, createdAt: 1, _id: 1 })
        .session(s)
    ).map((c) => ({
      id: String(c._id),
      type: c.type,
      icon: c.icon,
      name: c.name,
      isSystem: c.userId === null,
    }));
  }
  async save(
    userId: string,
    data: CategoryData,
    id: string | null,
    s: Session,
  ) {
    const fields = {
      ...data,
      nameKey: data.name.normalize("NFKC").toLowerCase(),
    };
    if (id)
      await LedgerCategory.updateOne(
        { _id: id, userId, deletedAt: null },
        { $set: fields, $inc: { revision: 1 } },
        { session: s },
      );
    else
      id = String(
        (await new LedgerCategory({ ...fields, userId }).save({ session: s }))
          ._id,
      );
    return { ...data, id, isSystem: false };
  }
  async renameDefaultDescriptions(
    user: string,
    category: Category,
    name: string,
    s: Session,
  ) {
    await LedgerEntry.updateMany(
      {
        ...active(user, category.id),
        description: category.name,
        notes: { $in: ["", null] },
      },
      { $set: { description: name } },
      { session: s },
    );
  }
  async used(user: string, id: string, s: Session) {
    return !!(await LedgerEntry.exists(active(user, id)).session(s));
  }
  async remove(
    userId: string,
    id: string,
    replacement: Category | undefined,
    s: Session,
  ) {
    if (replacement)
      await LedgerEntry.updateMany(
        active(userId, id),
        { $set: { categoryId: replacement.id } },
        { session: s },
      );
    await LedgerCategory.updateOne(
      { userId, _id: id, deletedAt: null },
      { $set: { deletedAt: new Date() }, $inc: { revision: 1 } },
      { session: s },
    );
  }
}
