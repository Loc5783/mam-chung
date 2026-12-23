process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";

import { GoogleGenAI } from "@google/genai";
import { env } from "../../../config/env";
import { ClaudeReader } from "../claude.reader";
import { GeminiReader, geminiHttpOptions } from "../gemini.reader";
import { pickReader } from "../index";
import { ReaderInput } from "../types";

type Call = { url: string; init: RequestInit };
type Reply = (init: RequestInit) => Response | Promise<Response>;
let calls: Call[];
let replies: Reply[];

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

/** Queues a reply from Gemini with this text and finish reason. */
function answer(text: string, finishReason = "STOP") {
  replies.push(() =>
    json(200, {
      candidates: [
        { content: { role: "model", parts: [{ text }] }, finishReason },
      ],
    }),
  );
}

function fail(status: number, message: string, reason: string) {
  replies.push(() =>
    json(status, { error: { code: status, message, status: reason } }),
  );
}

/** A reader whose Gemini client sends every request to the queued replies. */
function readerWith(options: { timeout?: number } = {}) {
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = replies.shift();
    if (!next) throw new Error("no reply queued");
    return next(init ?? {});
  };
  return new GeminiReader(
    new GoogleGenAI({
      apiKey: "test-key",
      httpOptions: { ...geminiHttpOptions(), ...options, fetch },
    }),
  );
}

beforeEach(() => {
  calls = [];
  replies = [];
});

describe("Gemini đọc câu ghi hộ", () => {
  it("gợi ý biểu tượng: gửi tên danh mục và trả danh sách", async () => {
    answer('{"icons":["🐝","🍯"]}');
    expect(await readerWith().icons("Nuôi ong")).toEqual(["🐝", "🍯"]);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.contents[0].parts[0].text).toBe("Nuôi ong");
    expect(body.generationConfig.responseJsonSchema.required).toEqual([
      "icons",
    ]);
  });

  it("gọi Gemini 3.5 Flash-Lite với lời dặn, khuôn theo danh mục và thinking thấp", async () => {
    answer(
      '{"items":[{"kind":"todo","title":"Mua sữa","deadline":null,"important":false}]}',
    );
    expect(await readerWith().read(input)).toEqual([
      { kind: "todo", title: "Mua sữa", deadline: null, important: false },
    ]);
    expect(calls[0].url).toContain(
      "models/gemini-3.5-flash-lite:generateContent",
    );
    expect(new Headers(calls[0].init.headers).get("x-goog-api-key")).toBe(
      "test-key",
    );
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.contents[0].parts[0].text).toBe("ăn trưa 45k");
    const system: string = body.systemInstruction.parts[0].text;
    expect(system).toContain("Today is 2026-12-22, a Tuesday.");
    expect(system).toContain("Income categories: Lương");
    expect(body.generationConfig).toMatchObject({
      responseMimeType: "application/json",
      maxOutputTokens: 4096,
      thinkingConfig: { thinkingLevel: "LOW" },
    });
    const expense =
      body.generationConfig.responseJsonSchema.properties.items.items.anyOf[0]
        .properties;
    expect(expense.kind.enum).toEqual(["expense"]);
    expect(expense.category.enum).toEqual(["Ăn uống", "Cà phê"]);
  });

  it("Gemini chặn câu vì an toàn thì trả về danh sách rỗng", async () => {
    replies.push(() =>
      json(200, { promptFeedback: { blockReason: "SAFETY" } }),
    );
    replies.push(() =>
      json(200, { candidates: [{ finishReason: "PROHIBITED_CONTENT" }] }),
    );
    const reader = readerWith();
    expect(await reader.read(input)).toEqual([]);
    expect(await reader.read(input)).toEqual([]);
  });

  it("Gemini dừng giữa chừng hoặc trả lời sai khuôn thì báo chưa đọc được", async () => {
    answer('{"items":[', "MAX_TOKENS");
    answer("không phải JSON");
    answer('{"foo":1}');
    const reader = readerWith();
    for (let i = 0; i < 3; i++)
      await expect(reader.read(input)).rejects.toMatchObject({
        status: 502,
        code: "AI_FAILED",
      });
  });

  it("khóa sai hoặc bị khóa thì báo kiểm tra khóa trong .env", async () => {
    fail(
      400,
      "API key not valid. Please pass a valid API key.",
      "INVALID_ARGUMENT",
    );
    fail(403, "Permission denied.", "PERMISSION_DENIED");
    fail(400, "Request contains an invalid argument.", "INVALID_ARGUMENT");
    const reader = readerWith();
    const notConnected = {
      status: 503,
      code: "AI_NOT_CONNECTED",
      message:
        "Khóa Gemini không dùng được. Bạn kiểm tra lại dòng GEMINI_API_KEY trong file apps/api/.env nhé.",
    };
    await expect(reader.read(input)).rejects.toMatchObject(notConnected);
    await expect(reader.read(input)).rejects.toMatchObject(notConnected);
    await expect(reader.read(input)).rejects.toMatchObject({
      status: 502,
      code: "AI_FAILED",
    });
  });

  it("hết lượt miễn phí (429) thì báo ngay, không thử lại", async () => {
    fail(429, "You exceeded your current quota.", "RESOURCE_EXHAUSTED");
    await expect(readerWith().read(input)).rejects.toMatchObject({
      status: 503,
      code: "AI_QUOTA",
      message:
        "Gemini đã hết lượt miễn phí. Bạn thử lại sau ít phút, hoặc sau 15 giờ chiều nếu đã hết lượt của hôm nay.",
    });
    expect(calls).toHaveLength(1);
  });

  it("Gemini quá tải thì thử lại một lần rồi báo bận", async () => {
    fail(503, "The model is overloaded.", "UNAVAILABLE");
    fail(503, "The model is overloaded.", "UNAVAILABLE");
    await expect(readerWith().read(input)).rejects.toMatchObject({
      status: 503,
      code: "AI_BUSY",
      message: "Gemini đang bận. Bạn thử lại sau ít phút nhé.",
    });
    expect(calls).toHaveLength(2);
  });

  it("quá giờ thì báo bận", async () => {
    // Plain Node throws the signal's DOMException named AbortError. Jest runs tests
    // in their own realm, where that object fails the SDK's `instanceof Error`
    // check, so the reply rejects with this realm's Error of the same name.
    const hang: Reply = (init) =>
      new Promise((_, reject) =>
        init.signal?.addEventListener("abort", () =>
          reject(
            Object.assign(new Error("This operation was aborted"), {
              name: "AbortError",
            }),
          ),
        ),
      );
    replies.push(hang, hang);
    await expect(readerWith({ timeout: 50 }).read(input)).rejects.toMatchObject(
      { status: 503, code: "AI_BUSY" },
    );
  });

  it("mất mạng thì báo không kết nối được", async () => {
    replies.push(() => {
      throw new TypeError("fetch failed");
    });
    await expect(readerWith().read(input)).rejects.toMatchObject({
      status: 503,
      code: "AI_OFFLINE",
      message:
        "Máy chủ không kết nối được tới Gemini. Bạn kiểm tra mạng rồi thử lại nhé.",
    });
    expect(calls).toHaveLength(1);
  });
});

describe("Chọn AI đọc câu", () => {
  it("có khóa Gemini thì dùng Gemini, không có thì dùng Claude", () => {
    expect(pickReader("test-key")).toBeInstanceOf(GeminiReader);
    expect(pickReader(undefined)).toBeInstanceOf(ClaudeReader);
  });

  it("bài kiểm tra không lấy khóa Gemini trong apps/api/.env", () => {
    expect(process.env.GEMINI_API_KEY).toBe("");
    expect(env.GEMINI_API_KEY).toBeUndefined();
  });
});
