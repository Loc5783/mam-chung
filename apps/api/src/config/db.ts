import mongoose from "mongoose";
import { env } from "./env";
import { User } from "../modules/users/model";
import { RefreshToken } from "../modules/auth/model";
import {
  LedgerWallet,
  LedgerCategory,
  LedgerEntry,
} from "../modules/ledger/models";
import { seedLedgerCategories } from "../modules/ledger/seed";
import { SavingsTarget, SavingsPayment } from "../modules/savings/models";
import { trainingModels } from "../modules/training/models";
import { seedTrainingExercises } from "../modules/training/seed";
import { todoModels } from "../modules/todos/models";
export async function connectDatabase() {
  await mongoose.connect(env.MONGODB_URI);
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName) {
    await mongoose.disconnect();
    throw new Error("MongoDB phải chạy replica set để bảo đảm transaction.");
  }

  const models = [
    User,
    RefreshToken,
    LedgerWallet,
    LedgerCategory,
    LedgerEntry,
    SavingsTarget,
    SavingsPayment,
    ...trainingModels,
    ...todoModels,
  ];
  await Promise.all(models.map((model) => model.init()));
  await seedLedgerCategories();
  await seedTrainingExercises();
}
