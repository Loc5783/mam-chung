import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { MongoCategoryRepository } from "../ledger/category.repository";
import { MascotController } from "./controller";
import { MascotService } from "./mascot.service";
import { mascotRoutes } from "./routes";
import { SentenceReader } from "./types";

const notConnected: SentenceReader = {
  read: async () => {
    throw new AppError(
      503,
      "AI_NOT_CONNECTED",
      "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.",
    );
  },
};

export function createMascotRouter() {
  return mascotRoutes(
    new MascotController(
      new MascotService(
        notConnected,
        new MongoCategoryRepository(),
        mongoUserAccess,
        mongoTransactions,
        systemClock,
      ),
    ),
  );
}
