import { mongoUserAccess } from "../../core/users";
import { mongoTransactions } from "../../core/transactions";
import { routes } from "./routes";
import { SavingsController } from "./controller";
import { SavingsService } from "./savings.service";
import { MongoSavingsRepository } from "./savings.repository";
export function createSavingsRouter() {
  return routes(
    new SavingsController(
      new SavingsService(
        new MongoSavingsRepository(),
        mongoUserAccess,
        mongoTransactions,
      ),
    ),
  );
}
