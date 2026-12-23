import { ClientSession, Types } from "mongoose";
import { TodoTask } from "./models";
import {
  Recurrence,
  StoredTodo,
  TodoPriority,
  TodoRepository,
  TodoStatus,
  TodoView,
} from "./types";

const toStoredTodo = (doc: InstanceType<typeof TodoTask>): StoredTodo => ({
  sortOrder: doc.sortOrder ?? null,
  id: doc.id as string,
  title: doc.title,
  description: doc.description ?? "",
  deadline: doc.deadline ?? null,
  priority: (doc.priority ?? "MEDIUM") as TodoPriority,
  status: (doc.status ?? "TODO") as TodoStatus,
  recurrence: (doc.recurrence ?? "none") as Recurrence,
  anchorDay: doc.anchorDay ?? null,
  completedAt: doc.completedAt ?? null,
  creatorName: doc.creatorName,
  listId: doc.listId ? doc.listId.toString() : null,
  estimateMinutes: doc.estimateMinutes ?? null,
  timeSpentSeconds: doc.timeSpentSeconds ?? 0,
  revision: doc.revision ?? 0,
});

function baseFilter(userId: string) {
  return {
    createdBy: new Types.ObjectId(userId),
    coupleId: null,
    kind: { $in: ["task", null] },
    deletedAt: null,
    status: { $ne: "CANCELLED" },
  };
}

const openRankStage = {
  $addFields: {
    hasNoDeadline: {
      $cond: [{ $eq: [{ $ifNull: ["$deadline", null] }, null] }, 1, 0],
    },
    unordered: {
      $cond: [{ $eq: [{ $ifNull: ["$sortOrder", null] }, null] }, 1, 0],
    },
    importantRank: {
      $cond: [{ $in: ["$priority", ["HIGH", "URGENT"]] }, 0, 1],
    },
  },
};

const openSortStage = {
  $sort: {
    hasNoDeadline: 1 as const,
    deadline: 1 as const,
    unordered: 1 as const,
    sortOrder: 1 as const,
    importantRank: 1 as const,
    createdAt: -1 as const,
    _id: -1 as const,
  },
};

export class MongoTodoRepository implements TodoRepository {
  async order(
    userId: string,
    today: string,
    ids: string[],
    session: ClientSession,
  ) {
    const rows = await TodoTask.aggregate<{ _id: Types.ObjectId }>([
      {
        $match: {
          ...baseFilter(userId),
          deadline: today,
          status: { $nin: ["DONE", "CANCELLED"] },
        },
      },
      openRankStage,
      openSortStage,
      { $project: { _id: 1 } },
    ]).session(session);
    const rank = new Map(ids.map((id, i) => [id, i]));
    const position = (row: { _id: Types.ObjectId }) =>
      rank.get(row._id.toString()) ?? ids.length;
    rows.sort((a, b) => position(a) - position(b));
    if (rows.length)
      await TodoTask.bulkWrite(
        rows.map(({ _id }, sortOrder) => ({
          updateOne: {
            filter: { _id, createdBy: userId },
            update: { $set: { sortOrder } },
          },
        })),
        { session },
      );
  }
  async missed(userId: string, today: string, session: ClientSession) {
    const rows = await TodoTask.aggregate([
      {
        $match: {
          ...baseFilter(userId),
          status: { $nin: ["DONE", "CANCELLED"] },
          deadline: { $lt: today },
          recurrence: { $in: ["daily", "weekly", "monthly"] },
        },
      },
      {
        $lookup: {
          from: TodoTask.collection.name,
          localField: "_id",
          foreignField: "sourceTaskId",
          as: "successors",
        },
      },
      { $match: { "successors.0": { $exists: false } } },
    ]).session(session);
    return rows.map((row) => toStoredTodo(TodoTask.hydrate(row)));
  }
  async list(
    userId: string,
    view: TodoView,
    today: string,
    page: number,
    limit: number,
    session: ClientSession,
  ): Promise<{ items: StoredTodo[]; total: number }> {
    const skip = (page - 1) * limit;

    if (view === "done") {
      const filter = { ...baseFilter(userId), status: "DONE" };
      const total = await TodoTask.countDocuments(filter).session(session);
      const rows = await TodoTask.find(filter)
        .sort({ completedAt: -1, updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .session(session);
      return { items: rows.map(toStoredTodo), total };
    }

    const filter = {
      ...baseFilter(userId),
      status: { $nin: ["DONE", "CANCELLED"] },
      ...(view === "today"
        ? { deadline: today }
        : view === "expired"
          ? { deadline: { $lt: today } }
          : { $or: [{ deadline: null }, { deadline: { $gte: today } }] }),
    };
    const total = await TodoTask.countDocuments(filter).session(session);
    const rows = await TodoTask.aggregate([
      { $match: filter },
      openRankStage,
      view === "expired" ? { $sort: { deadline: -1, _id: -1 } } : openSortStage,
      { $skip: skip },
      { $limit: limit },
    ]).session(session);

    return {
      items: rows.map((row) => toStoredTodo(TodoTask.hydrate(row))),
      total,
    };
  }

  async findById(
    userId: string,
    todoId: string,
    session: ClientSession,
  ): Promise<StoredTodo | null> {
    const doc = await TodoTask.findOne({
      _id: todoId,
      ...baseFilter(userId),
    }).session(session);
    return doc ? toStoredTodo(doc) : null;
  }

  async create(
    userId: string,
    input: {
      title: string;
      description?: string;
      deadline: string | null;
      estimateMinutes: number | null;
      priority: TodoPriority;
      recurrence: Recurrence;
      anchorDay: number | null;
      creatorName: string;
      sortOrder?: number | null;
      sourceTaskId?: string | null;
      listId?: string | null;
    },
    session: ClientSession,
  ): Promise<StoredTodo> {
    const [doc] = await TodoTask.create(
      [
        {
          title: input.title,
          estimateMinutes: input.estimateMinutes,
          description: input.description ?? "",
          deadline: input.deadline,
          priority: input.priority,
          status: "TODO",
          createdBy: userId,
          creatorName: input.creatorName,
          coupleId: null,
          kind: "task",
          recurrence: input.recurrence,
          anchorDay: input.anchorDay,
          sortOrder: input.sortOrder,
          sourceTaskId: input.sourceTaskId ?? null,
          listId: input.listId ?? null,
          revision: 0,
        },
      ],
      { session },
    );
    return toStoredTodo(doc);
  }

  async update(
    userId: string,
    todoId: string,
    input: {
      title: string;
      deadline: string | null;
      estimateMinutes: number | null;
      priority: TodoPriority;
      recurrence: Recurrence;
      anchorDay: number | null;
      nextRevision: number;
    },
    session: ClientSession,
  ): Promise<StoredTodo> {
    const doc = await TodoTask.findOneAndUpdate(
      { _id: todoId, ...baseFilter(userId) },
      {
        $set: {
          title: input.title,
          estimateMinutes: input.estimateMinutes,
          deadline: input.deadline,
          priority: input.priority,
          recurrence: input.recurrence,
          anchorDay: input.anchorDay,
          revision: input.nextRevision,
        },
      },
      { new: true, session },
    );
    return toStoredTodo(doc!);
  }

  async addTime(
    userId: string,
    todoId: string,
    seconds: number,
    session: ClientSession,
  ) {
    const doc = await TodoTask.findOneAndUpdate(
      { _id: todoId, ...baseFilter(userId) },
      { $inc: { timeSpentSeconds: seconds } },
      { new: true, session },
    );
    return doc ? toStoredTodo(doc) : null;
  }
  async markCompleted(
    userId: string,
    todoId: string,
    completedAt: Date,
    nextRevision: number,
    session: ClientSession,
  ): Promise<StoredTodo> {
    const doc = await TodoTask.findOneAndUpdate(
      { _id: todoId, ...baseFilter(userId) },
      {
        $set: {
          status: "DONE",
          completedAt,
          completedBy: userId,
          revision: nextRevision,
        },
      },
      { new: true, session },
    );
    return toStoredTodo(doc!);
  }

  async markReopened(
    userId: string,
    todoId: string,
    nextRevision: number,
    session: ClientSession,
  ): Promise<StoredTodo> {
    const doc = await TodoTask.findOneAndUpdate(
      { _id: todoId, ...baseFilter(userId) },
      {
        $set: {
          status: "TODO",
          completedAt: null,
          completedBy: null,
          revision: nextRevision,
        },
      },
      { new: true, session },
    );
    return toStoredTodo(doc!);
  }

  async hasSpawnedFrom(
    sourceTaskId: string,
    session: ClientSession,
  ): Promise<boolean> {
    const exists = await TodoTask.exists({ sourceTaskId }).session(session);
    return Boolean(exists);
  }

  async softDelete(
    userId: string,
    todoId: string,
    deletedAt: Date,
    nextRevision: number,
    session: ClientSession,
  ): Promise<void> {
    await TodoTask.updateOne(
      { _id: todoId, ...baseFilter(userId) },
      { $set: { deletedAt, revision: nextRevision } },
      { session },
    );
  }

  async summary(
    userId: string,
    today: string,
    session: ClientSession,
  ): Promise<{ today: number; overdue: number; items: StoredTodo[] }> {
    const openBase = {
      ...baseFilter(userId),
      status: { $nin: ["DONE", "CANCELLED"] },
    };

    const todayCount = await TodoTask.countDocuments({
      ...openBase,
      deadline: today,
    }).session(session);
    const overdueCount = await TodoTask.countDocuments({
      ...openBase,
      deadline: { $ne: null, $lt: today },
    }).session(session);
    const topRows = await TodoTask.aggregate([
      { $match: { ...openBase, deadline: today } },
      openRankStage,
      openSortStage,
      { $limit: 5 },
    ]).session(session);

    return {
      today: todayCount,
      overdue: overdueCount,
      items: topRows.map((row) => toStoredTodo(TodoTask.hydrate(row))),
    };
  }

  async stats(userId: string, since: Date, session: ClientSession) {
    const done = await TodoTask.find(
      { ...baseFilter(userId), status: "DONE", completedAt: { $gte: since } },
      "completedAt deadline",
    ).session(session);
    const open = await TodoTask.find(
      { ...baseFilter(userId), status: { $nin: ["DONE", "CANCELLED"] } },
      "deadline",
    ).session(session);
    return {
      done: done.map((d) => ({
        completedAt: d.completedAt!,
        deadline: d.deadline ?? null,
      })),
      open: open.map((d) => d.deadline ?? null),
    };
  }
}
