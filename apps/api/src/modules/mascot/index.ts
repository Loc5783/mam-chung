import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import Anthropic from "@anthropic-ai/sdk";
import { MongoCategoryRepository } from "../ledger/category.repository";
import { MascotController } from "./controller";
import { MascotService } from "./mascot.service";
import { mascotRoutes } from "./routes";
import { ClaudeReader } from "./claude.reader";

export function createMascotRouter() {
  return mascotRoutes(
    new MascotController(
      new MascotService(
        new ClaudeReader(new Anthropic({ timeout: 25_000, maxRetries: 1 })),
        new MongoCategoryRepository(),
        mongoUserAccess,
        mongoTransactions,
        systemClock,
      ),
    ),
  );
}
