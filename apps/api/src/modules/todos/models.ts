import { Schema, model } from "mongoose";

const todoTaskSchema = new Schema(
  {
    listId: { type: Schema.Types.ObjectId, default: null },
    position: { type: String, default: null },
    startDate: { type: String, default: null },
    deadlineHasTime: { type: Boolean, default: false },
    deadlineTime: { type: String, default: null },
    deadlineTimezone: { type: String, default: null },
    lastNudgedAt: { type: Date, default: null },
    reminderAt: { type: Date, default: null },
    estimateMinutes: { type: Number, default: null },
    timeSpentSeconds: { type: Number, default: 0 },
    completedBy: { type: Schema.Types.ObjectId, default: null },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    deadline: { type: String, default: null },
    priority: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "URGENT"],
      default: "MEDIUM",
    },
    status: {
      type: String,
      enum: ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"],
      default: "TODO",
    },
    createdBy: { type: Schema.Types.ObjectId, required: true, index: true },
    coupleId: { type: Schema.Types.ObjectId, default: null, index: true },
    assignedTo: { type: Schema.Types.ObjectId, default: null },
    assignmentVersion: { type: Number, default: 0 },
    creatorName: { type: String, required: true },
    kind: { type: String, enum: ["task", "shopping"], default: "task" },
    labels: { type: [String], default: [] },
    checklist: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            text: { type: String, required: true },
            done: { type: Boolean, default: false },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    recurrence: {
      type: String,
      enum: ["none", "daily", "weekly", "monthly"],
      default: "none",
    },
    recurrenceRule: {
      type: new Schema(
        {
          frequency: { type: String, enum: ["daily", "weekly", "monthly"] },
          interval: { type: Number, default: 1 },
          weekdays: { type: [Number], default: [] },
        },
        { _id: false },
      ),
      default: null,
    },
    sortOrder: { type: Number, default: null },
    anchorDay: { type: Number, default: null },
    completedAt: { type: Date, default: null },
    sourceTaskId: { type: Schema.Types.ObjectId, default: null },
    revision: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

todoTaskSchema.index(
  { sourceTaskId: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceTaskId: { $type: "objectId" } },
  },
);
todoTaskSchema.index({ coupleId: 1, deletedAt: 1, deadline: 1 });
todoTaskSchema.index({ coupleId: 1, deletedAt: 1, status: 1, completedAt: 1 });
todoTaskSchema.index({ createdBy: 1, deletedAt: 1, status: 1, completedAt: 1 });
todoTaskSchema.index({ coupleId: 1, listId: 1, position: 1 });
todoTaskSchema.index({ createdBy: 1, listId: 1, position: 1 });
todoTaskSchema.index({ assignedTo: 1, status: 1, deadline: 1 });
todoTaskSchema.index(
  { reminderAt: 1 },
  { partialFilterExpression: { reminderAt: { $type: "date" } } },
);

export const TodoTask = model("TodoTask", todoTaskSchema, "tasks");
export const todoModels = [TodoTask];
