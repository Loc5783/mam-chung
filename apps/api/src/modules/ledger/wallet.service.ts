import { addMoney } from "../../utils/money";
import { AppError } from "../../utils/AppError";
import type { ClientSession } from "mongoose";
import { WalletRepository } from "./types";
export class LedgerWalletProvider {
  constructor(private readonly repo: WalletRepository) {}
  async getOrCreate(userId: string, session: ClientSession) {
    return (
      (await this.repo.findDefault(userId, session)) ??
      this.repo.create(userId, session)
    );
  }

  async adjust(
    user: string,
    id: string,
    s: ClientSession,
    ...changes: number[]
  ) {
    const wallet = await this.repo.find(user, id, s);
    if (!wallet) throw new AppError(404, "NOT_FOUND", "Không tìm thấy ví.");
    await this.repo.update(user, id, addMoney(wallet.balance, ...changes), s);
  }
}
