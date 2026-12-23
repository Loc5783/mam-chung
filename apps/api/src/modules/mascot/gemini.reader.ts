import {
  ApiError,
  FinishReason,
  GoogleGenAI,
  HttpOptions,
  ThinkingLevel,
} from "@google/genai";
import { logger } from "../../config/logger";
import { AppError } from "../../utils/AppError";
import {
  iconInstructions,
  iconSchema,
  instructions,
  outputSchema,
} from "./prompt";
import { ReaderInput, SentenceReader } from "./types";

/** Why Gemini stops when it will not answer a sentence, for safety. */
const BLOCKED = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

/**
 * One retry when Gemini is down or slow, none when the free quota is used up.
 * A new object each time, because the SDK changes the one it is given.
 */
export function geminiHttpOptions(): HttpOptions {
  return {
    timeout: 25_000,
    retryOptions: { attempts: 2, httpStatusCodes: [500, 502, 503, 504] },
  };
}

const failed = () =>
  new AppError(
    502,
    "AI_FAILED",
    "Bé Mầm chưa đọc được câu này. Bạn thử lại nhé.",
  );
const busy = () =>
  new AppError(503, "AI_BUSY", "Gemini đang bận. Bạn thử lại sau ít phút nhé.");

/** A Gemini SDK error as a message the owner can act on. */
export function geminiError(error: unknown): AppError {
  if (error instanceof ApiError) {
    if (
      error.status === 401 ||
      error.status === 403 ||
      (error.status === 400 && /API[ _]KEY/i.test(error.message))
    )
      return new AppError(
        503,
        "AI_NOT_CONNECTED",
        "Khóa Gemini không dùng được. Bạn kiểm tra lại dòng GEMINI_API_KEY trong file apps/api/.env nhé.",
      );
    if (error.status === 429)
      return new AppError(
        503,
        "AI_QUOTA",
        "Gemini đã hết lượt miễn phí. Bạn thử lại sau ít phút, hoặc sau 15 giờ chiều nếu đã hết lượt của hôm nay.",
      );
    return error.status >= 500 ? busy() : failed();
  }
  const name = (error as { name?: unknown } | null)?.name;
  if (name === "AbortError" || name === "TimeoutError") return busy();
  if (error instanceof TypeError && error.message === "fetch failed")
    return new AppError(
      503,
      "AI_OFFLINE",
      "Máy chủ không kết nối được tới Gemini. Bạn kiểm tra mạng rồi thử lại nhé.",
    );
  return failed();
}

/** Never logs the sentence: only what says why Gemini did not answer. */
function log(error: unknown) {
  const name = error instanceof Error ? error.name : typeof error;
  if (!(error instanceof ApiError)) {
    logger.warn({ name }, "Gemini không trả lời được");
    return;
  }
  let reason: unknown;
  let detail: string | undefined;
  try {
    const body = JSON.parse(error.message) as {
      error?: { status?: unknown; message?: unknown };
    };
    reason = body.error?.status;
    if (typeof body.error?.message === "string")
      detail = body.error.message.slice(0, 300);
  } catch {
    // Not JSON: the status says enough.
  }
  logger.warn(
    { name, status: error.status, reason, detail },
    "Gemini không trả lời được",
  );
}

function badAnswer(finishReason: string | undefined) {
  logger.warn({ finishReason }, "Gemini trả lời không đúng khuôn");
  return failed();
}

export class GeminiReader implements SentenceReader {
  constructor(private client: GoogleGenAI) {}

  read(input: ReaderInput) {
    return this.ask(
      input.text,
      instructions(input),
      outputSchema(input.expense, input.income),
      "items",
    );
  }

  icons(name: string) {
    return this.ask(name, iconInstructions, iconSchema, "icons");
  }

  /** The list under this key in Gemini's answer; [] when it declines. */
  private async ask(
    text: string,
    systemInstruction: string,
    responseJsonSchema: object,
    key: string,
  ): Promise<unknown[]> {
    const response = await this.client.models
      .generateContent({
        model: "gemini-3.5-flash-lite",
        contents: text,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 4096,
        },
      })
      .catch((error: unknown) => {
        log(error);
        throw geminiError(error);
      });
    if (response.promptFeedback?.blockReason) return [];
    const finish = response.candidates?.[0]?.finishReason;
    if (finish && BLOCKED.has(finish)) return [];
    const reply = response.text;
    if (finish !== FinishReason.STOP || !reply) throw badAnswer(finish);
    let answer: unknown;
    try {
      answer = JSON.parse(reply);
    } catch {
      throw badAnswer(finish);
    }
    const items = (answer as Record<string, unknown> | null)?.[key];
    if (!Array.isArray(items)) throw badAnswer(finish);
    return items;
  }
}
