import { ClientSession } from "mongoose";
import { inTransaction } from "../utils/transaction";
export interface TransactionRunner {
  run<T>(work: (session: ClientSession) => Promise<T>): Promise<T>;
}
export const mongoTransactions: TransactionRunner = { run: inTransaction };
