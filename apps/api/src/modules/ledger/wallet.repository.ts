import type { ClientSession as Session } from "mongoose";
import { LedgerWallet } from "./models";
import { WalletRepository } from "./types";
function wallet(w: { _id: unknown; balance: number; allowNegative: boolean }) {
  return {
    id: String(w._id),
    balance: w.balance,
    allowNegative: w.allowNegative,
  };
}
export class MongoWalletRepository implements WalletRepository {
  async findDefault(userId: string, s: Session) {
    const w = await LedgerWallet.findOne({
      userId,
      systemKey: "ledger",
      deletedAt: null,
    }).session(s);
    return w && wallet(w);
  }
  async create(userId: string, s: Session) {
    return wallet(
      await new LedgerWallet({
        userId,
        systemKey: "ledger",
        name: "Sổ chi tiêu",
        type: "cash",
        allowNegative: true,
      }).save({ session: s }),
    );
  }
}
