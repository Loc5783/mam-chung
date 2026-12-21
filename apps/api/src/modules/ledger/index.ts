import { mongoUserAccess } from "../../core/users";
import { mongoTransactions } from "../../core/transactions";
import { routes } from "./routes";
import { LedgerController } from "./controller";
import { MongoCategoryRepository } from "./category.repository";
import { MongoWalletRepository } from "./wallet.repository";
import { LedgerWalletProvider } from "./wallet.service";
import { CategoryService } from "./category.service";
const categories = new MongoCategoryRepository();
export const walletProvider = new LedgerWalletProvider(
  new MongoWalletRepository(),
);
export function createLedgerRouter() {
  return routes(
    new LedgerController(
      new CategoryService(categories, mongoUserAccess, mongoTransactions),
    ),
  );
}
