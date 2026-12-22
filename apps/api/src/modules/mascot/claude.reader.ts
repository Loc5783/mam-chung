import Anthropic from "@anthropic-ai/sdk";
import { logger } from "../../config/logger";
import { AppError } from "../../utils/AppError";
import { ReaderInput, SentenceReader } from "./types";

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const kind = (name: string) => ({ type: "string", const: name });
const date = { type: "string", format: "date" };

/** The JSON Claude must answer with: one list of entries of the kinds the book has. */
export function outputSchema(expense: string[], income: string[]) {
  const money = (name: string, names: string[]) =>
    object({
      kind: kind(name),
      amount: { type: "integer" },
      category: { type: "string", enum: names },
      date,
      note: { type: ["string", "null"] },
    });
  const kinds = [
    ...(expense.length ? [money("expense", expense)] : []),
    ...(income.length ? [money("income", income)] : []),
    object({
      kind: kind("todo"),
      title: { type: "string" },
      deadline: { anyOf: [date, { type: "null" }] },
      important: { type: "boolean" },
    }),
    object({ kind: kind("weight"), kg: { type: "number" }, date }),
  ];
  return object({ items: { type: "array", items: { anyOf: kinds } } });
}

export function instructions({
  today,
  expense,
  income,
}: Omit<ReaderInput, "text">) {
  const weekday = weekdays[new Date(`${today}T00:00:00Z`).getUTCDay()];
  return [
    "You read one sentence that the owner of a personal Vietnamese money and habits book typed, and turn it into entries for the book.",
    "",
    "Entry kinds:",
    '- expense: money the owner spent. income: money the owner received. amount is a whole number of Vietnamese đồng. Read Vietnamese shorthand: "45k", "45 nghìn" and "45 ngàn" are 45000; "1tr", "1 triệu" and "1 củ" are 1000000; "2tr5" is 2500000; "1 lít" is 100000. category is the closest of the names listed for that kind. note is a few words from the sentence that say what the money was for, without the amount, or null.',
    '- todo: something the owner plans to do. title is a short task in the owner\'s words, starting with a capital letter. deadline is the day it is due, or null when the sentence names no day. important is true only when the sentence says it is important or urgent, such as "quan trọng" or "gấp".',
    '- weight: the owner\'s own body weight in kilograms, such as "cân 68,5kg" or "nặng 70 ký". The weight of something bought is not this kind.',
    "",
    `Dates are YYYY-MM-DD. Today is ${today}, a ${weekday}. In Vietnamese, "thứ 2" is Monday through "thứ 7", Saturday, and "chủ nhật" is Sunday. Work out "hôm nay", "hôm qua", "mai", "ngày kia" and weekday names from today. An expense, income or weight with no day in the sentence is today.`,
    "",
    "Make one entry for each thing the sentence mentions, in the order it mentions them. Never invent an amount: money with no amount is not an entry. Leave out anything that is none of these kinds. If nothing fits, return an empty list.",
    "",
    ...(expense.length ? [`Expense categories: ${expense.join(", ")}`] : []),
    ...(income.length ? [`Income categories: ${income.join(", ")}`] : []),
  ].join("\n");
}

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

  async read(input: ReaderInput): Promise<unknown[]> {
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
            schema: outputSchema(input.expense, input.income),
          },
        },
        system: instructions(input),
        messages: [{ role: "user", content: input.text }],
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
    const items = (answer as { items?: unknown } | null)?.items;
    if (!Array.isArray(items)) throw failed();
    return items;
  }
}
