import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { MongoCategoryRepository } from "../ledger/category.repository";
import { MascotController } from "./controller";
import { MascotService } from "./mascot.service";
import { mascotRoutes } from "./routes";
import { ClaudeReader } from "./claude.reader";
import { GeminiReader, geminiHttpOptions } from "./gemini.reader";
import { SentenceReader } from "./types";

/** Gemini when apps/api/.env has a GEMINI_API_KEY, otherwise Claude. */
export function pickReader(geminiKey: string | undefined): SentenceReader {
  if (geminiKey) {
    logger.info("Bé Mầm ghi hộ dùng Gemini");
    return new GeminiReader(
      new GoogleGenAI({ apiKey: geminiKey, httpOptions: geminiHttpOptions() }),
    );
  }
  logger.info("Bé Mầm ghi hộ dùng Claude");
  return new ClaudeReader(new Anthropic({ timeout: 25_000, maxRetries: 1 }));
}

export function createMascotRouter() {
  return mascotRoutes(
    new MascotController(
      new MascotService(
        pickReader(env.GEMINI_API_KEY),
        new MongoCategoryRepository(),
        mongoUserAccess,
        mongoTransactions,
        systemClock,
      ),
    ),
  );
}
