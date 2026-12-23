import Anthropic from "@anthropic-ai/sdk";
import { logger } from "../../config/logger";
import { AppError } from "../../utils/AppError";
import {
  iconInstructions,
  iconSchema,
  instructions,
  outputSchema,
} from "./prompt";
import { ReaderInput, SentenceReader } from "./types";

const notConnected = () =>
  new AppError(
    503,
    "AI_NOT_CONNECTED",
    "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.",
  );
const failed = () =>
  new AppError(
    502,
    "AI_FAILED",
    "Bé Mầm chưa đọc được câu này. Bạn thử lại nhé.",
  );

/** An Anthropic SDK error as a message the owner can act on; any other error unchanged. */
export function aiError(error: unknown): unknown {
  if (!(error instanceof Anthropic.AnthropicError)) return error;
  if (error instanceof Anthropic.CredentialsError) return notConnected();
  if (
    error instanceof Anthropic.PaymentRequiredError ||
    error instanceof Anthropic.EnforcedSpendLimitReachedError ||
    error instanceof Anthropic.ContractSpendLimitReachedError ||
    (error instanceof Anthropic.APIError && error.type === "billing_error") ||
    // A Console organization with no credits answers 400 with this message.
    (error instanceof Anthropic.BadRequestError &&
      /credit balance is too low/i.test(error.apiMessage ?? ""))
  )
    return new AppError(
      503,
      "AI_NO_CREDIT",
      "Tài khoản Claude đã hết tiền hoặc chạm hạn mức chi. Bạn xem lại trong Claude Console nhé.",
    );
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  )
    return notConnected();
  if (
    error instanceof Anthropic.RateLimitError ||
    error instanceof Anthropic.OverloadedError ||
    error instanceof Anthropic.APIConnectionTimeoutError
  )
    return new AppError(
      503,
      "AI_BUSY",
      "Claude đang bận. Bạn thử lại sau ít phút nhé.",
    );
  if (error instanceof Anthropic.APIConnectionError)
    return new AppError(
      503,
      "AI_OFFLINE",
      "Máy chủ không kết nối được tới Claude. Bạn kiểm tra mạng rồi thử lại nhé.",
    );
  return failed();
}

/** Never logs the sentence: only what says why Claude did not answer. */
function log(error: unknown) {
  if (error instanceof Anthropic.APIError)
    logger.warn(
      {
        name: error.name,
        status: error.status,
        type: error.type,
        requestId: error.requestID,
      },
      "Claude không trả lời được",
    );
  else if (error instanceof Anthropic.AnthropicError)
    logger.warn({ name: error.name }, "Claude không trả lời được");
}

export class ClaudeReader implements SentenceReader {
  constructor(private client: Anthropic) {}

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

  /** The list under this key in Claude's answer; [] when it declines. */
  private async ask(
    text: string,
    system: string,
    schema: Record<string, unknown>,
    key: string,
  ): Promise<unknown[]> {
    const message = await this.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 4096,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
          effort: "low",
          format: {
            type: "json_schema",
            schema,
          },
        },
        system,
        messages: [{ role: "user", content: text }],
      })
      .catch((error: unknown) => {
        log(error);
        throw aiError(error);
      });
    if (message.stop_reason === "refusal") return [];
    // After a fallback, unfinished JSON can come before the answer.
    const texts = message.content.flatMap((block) =>
      block.type === "text" ? [block.text] : [],
    );
    if (message.stop_reason !== "end_turn" || !texts.length) throw failed();
    let answer: unknown;
    try {
      answer = JSON.parse(texts[texts.length - 1]);
    } catch {
      throw failed();
    }
    const items = (answer as Record<string, unknown> | null)?.[key];
    if (!Array.isArray(items)) throw failed();
    return items;
  }
}
