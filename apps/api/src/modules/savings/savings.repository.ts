import type { ClientSession as Session } from "mongoose";
import { SavingsTarget, SavingsPayment } from "./models";
import { SavingsRepository, GoalData, Payment, StoredGoal } from "./types";
function goal(g: InstanceType<typeof SavingsTarget>): StoredGoal {
  return {
    id: String(g._id),
    name: g.name,
    targetAmount: g.targetAmount,
    savedAmount: g.savedAmount,
    deadline: g.deadline ?? null,
    notes: g.notes,
  };
}
function payment(c: InstanceType<typeof SavingsPayment>): Payment {
  return { id: String(c._id), amount: c.amount, date: c.date, notes: c.notes };
}
const active = (userId: string, _id: string) => ({
  userId,
  _id,
  deletedAt: null,
});
export class MongoSavingsRepository implements SavingsRepository {
  async list(userId: string, s: Session) {
    return (
      await SavingsTarget.find({ userId, deletedAt: null })
        .sort({ _id: -1 })
        .session(s)
    ).map(goal);
  }
  async find(user: string, id: string, s: Session) {
    const g = await SavingsTarget.findOne(active(user, id)).session(s);
    return g && goal(g);
  }
  async create(userId: string, data: GoalData, s: Session) {
    return goal(
      await new SavingsTarget({ ...data, userId }).save({ session: s }),
    );
  }
  async update(user: string, id: string, patch: Partial<GoalData>, s: Session) {
    return goal(
      await SavingsTarget.findOneAndUpdate(
        active(user, id),
        { $set: patch },
        { new: true, session: s },
      ).orFail(),
    );
  }
  async remove(user: string, id: string, s: Session) {
    await SavingsTarget.updateOne(
      active(user, id),
      { $set: { deletedAt: new Date() } },
      { session: s },
    );
  }
  async add(
    userId: string,
    goalId: string,
    data: Omit<Payment, "id">,
    s: Session,
  ) {
    return payment(
      await new SavingsPayment({ ...data, userId, goalId }).save({
        session: s,
      }),
    );
  }
  async undo(user: string, goalId: string, key: string, s: Session) {
    const row = await SavingsPayment.findOneAndUpdate(
      { ...active(user, key), goalId },
      { $set: { deletedAt: new Date() } },
      { session: s },
    );
    return row?.amount ?? null;
  }
  async history(
    userId: string,
    goalId: string,
    page: number,
    limit: number,
    s: Session,
  ) {
    const filter = { userId, goalId, deletedAt: null };
    const total = await SavingsPayment.countDocuments(filter).session(s);
    const rows = await SavingsPayment.find(filter)
      .session(s)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    return { items: rows.map(payment), total };
  }
}
