import { Schema, model } from "mongoose";
const base = {
  userId: { type: Schema.Types.ObjectId, required: true },
  deletedAt: { type: Date, default: null },
};
const goal = new Schema(
  {
    ...base,
    name: { type: String, required: true },
    targetAmount: { type: Number, required: true },
    savedAmount: { type: Number, default: 0 },
    deadline: { type: String, default: null },
    notes: { type: String, default: "" },
    color: { type: String, default: "#7E9B57" },
  },
  { timestamps: true },
);
goal.index({ userId: 1, deletedAt: 1 });
export const SavingsTarget = model("SavingsTarget", goal, "goals");
const contribution = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    goalId: { type: Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true },
    date: { type: Date, required: true },
    notes: { type: String, default: "" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
contribution.index({ userId: 1, goalId: 1, date: -1 });
export const SavingsPayment = model(
  "SavingsPayment",
  contribution,
  "goalcontributions",
);
