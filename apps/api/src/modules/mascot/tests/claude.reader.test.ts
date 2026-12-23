import Anthropic from "@anthropic-ai/sdk";
import { aiError, ClaudeReader } from "../claude.reader";
import { instructions, outputSchema } from "../prompt";
import { ReaderInput } from "../types";

type Call = { url: string; init: RequestInit };
let calls: Call[];
let replies: (() => Response)[];
let reader: ClaudeReader;

const input: ReaderInput = {
  text: "ăn trưa 45k",
  today: "2026-12-22",
  expense: ["Ăn uống", "Cà phê"],
  income: ["Lương"],
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** Queues a reply from Claude with the given stop reason and content. */
function answer(message: { stop_reason: string; content: unknown[] }) {
  replies.push(() =>
    json(200, {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
      ...message,
    }),
  );
}

function fail(status: number, type: string, errorCode?: string) {
  replies.push(() =>
    json(status, {
      type: "error",
      error: {
        type,
        message: "x",
        ...(errorCode ? { details: { error_code: errorCode } } : {}),
      },
    }),
  );
}

function offline() {
  replies.push(() => {
    throw new TypeError("fetch failed");
  });
}

beforeEach(() => {
  calls = [];
  replies = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = replies.shift();
    if (!next) throw new Error("no reply queued");
    return next();
  };
  reader = new ClaudeReader(
    new Anthropic({ apiKey: "test-key", maxRetries: 0, fetch }),
  );
});

type Schema = {
  properties: {
    items: {
      items: {
        anyOf: {
          properties: {
            kind: { enum: string[] };
            category?: { enum: string[] };
          };
        }[];
      };
    };
  };
};

describe("Claude đọc câu ghi hộ", () => {
  it("gợi ý biểu tượng: gửi tên danh mục và trả danh sách", async () => {
    answer({
      stop_reason: "end_turn",
      content: [{ type: "text", text: '{"icons":["🐝"]}' }],
    });
    expect(await reader.icons("Nuôi ong")).toEqual(["🐝"]);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.messages[0].content).toBe("Nuôi ong");
    expect(body.output_config.format.schema.required).toEqual(["icons"]);
  });

  it("gọi Opus 5.5 với effort thấp, fallback mặc định và khuôn theo danh mục", async () => {
    answer({
      stop_reason: "end_turn",
      content: [
        {
          type: "text",
          text: '{"items":[{"kind":"todo","title":"Mua sữa","deadline":null,"important":false}]}',
        },
      ],
    });
    expect(await reader.read(input)).toEqual([
      { kind: "todo", title: "Mua sữa", deadline: null, important: false },
    ]);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({
      model: "claude-opus-5-5",
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema" } },
      messages: [{ role: "user", content: "ăn trưa 45k" }],
    });
    expect(body.thinking).toBeUndefined();
    expect(new Headers(calls[0].init.headers).get("anthropic-beta")).toContain(
      "server-side-fallback-2026-07-01",
    );
    expect(body.system).toContain("Today is 2026-12-22, a Tuesday.");
    expect(body.system).toContain("Expense categories: Ăn uống, Cà phê");
    expect(body.system).toContain("Income categories: Lương");
    const schema = body.output_config.format.schema as Schema;
    expect(
      schema.properties.items.items.anyOf[0].properties.category?.enum,
    ).toEqual(["Ăn uống", "Cà phê"]);
  });

  it("không có danh mục chi thì khuôn và lời dặn không có khoản chi", () => {
    const schema = outputSchema([], ["Lương"]) as unknown as Schema;
    expect(
      schema.properties.items.items.anyOf.map((k) => k.properties.kind.enum[0]),
    ).toEqual(["income", "todo", "weight"]);
    expect(
      instructions({ today: "2026-12-22", expense: [], income: ["Lương"] }),
    ).not.toContain("Expense categories");
  });

  it("đọc khối chữ cuối cùng", async () => {
    answer({
      stop_reason: "end_turn",
      content: [
        { type: "text", text: '{"items":[' },
        { type: "text", text: '{"items":[]}' },
      ],
    });
    expect(await reader.read(input)).toEqual([]);
  });

  it("Claude từ chối thì không có mục nào", async () => {
    answer({ stop_reason: "refusal", content: [] });
    expect(await reader.read(input)).toEqual([]);
  });

  it("câu trả lời bị cắt thì báo lỗi", async () => {
    answer({
      stop_reason: "max_tokens",
      content: [{ type: "text", text: '{"items":[' }],
    });
    await expect(reader.read(input)).rejects.toMatchObject({
      status: 502,
      code: "AI_FAILED",
    });
  });

  it.each([
    [401, "authentication_error", undefined, "AI_NOT_CONNECTED"],
    [403, "permission_error", undefined, "AI_NOT_CONNECTED"],
    [402, "billing_error", undefined, "AI_NO_CREDIT"],
    [429, "rate_limit_error", "enforced_spend_limit_reached", "AI_NO_CREDIT"],
    [429, "rate_limit_error", undefined, "AI_BUSY"],
    [529, "overloaded_error", undefined, "AI_BUSY"],
    [500, "api_error", undefined, "AI_FAILED"],
  ])("lỗi %i %s %s đổi thành %s", async (status, type, errorCode, code) => {
    fail(status, type, errorCode);
    await expect(reader.read(input)).rejects.toMatchObject({ code });
  });

  it("tài khoản Console chưa có tiền (lỗi 400 của Claude) thì báo hết tiền", async () => {
    replies.push(() =>
      json(400, {
        type: "error",
        error: {
          type: "invalid_request_error",
          message:
            "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
        },
      }),
    );
    await expect(reader.read(input)).rejects.toMatchObject({
      status: 503,
      code: "AI_NO_CREDIT",
    });
    fail(400, "invalid_request_error");
    await expect(reader.read(input)).rejects.toMatchObject({
      code: "AI_FAILED",
    });
  });

  it("mất mạng, quá giờ, chưa đăng nhập và lỗi khác", async () => {
    offline();
    await expect(reader.read(input)).rejects.toMatchObject({
      code: "AI_OFFLINE",
    });
    expect(aiError(new Anthropic.APIConnectionTimeoutError())).toMatchObject({
      code: "AI_BUSY",
    });
    expect(aiError(new Anthropic.CredentialsError("none"))).toMatchObject({
      status: 503,
      code: "AI_NOT_CONNECTED",
      message:
        "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.",
    });
    const bug = new TypeError("bug");
    expect(aiError(bug)).toBe(bug);
  });
});
