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
}
