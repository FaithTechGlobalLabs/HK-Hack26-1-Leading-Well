import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OpenAI from "openai";
import { POST } from "../route";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  getCurrentUser: vi.fn(),
  getStaffConsent: vi.fn(),
  runAssistantTool: vi.fn(),
  getLocale: vi.fn(async () => "zh-Hant"),
}));

vi.mock("openai", () => {
  class FakeAPIError extends Error {
    status: number;
    error: unknown;
    constructor(status: number, body: unknown, message?: string) {
      super(message ?? String(status));
      this.status = status;
      this.error = body ?? {};
    }
  }
  class FakeOpenAI {
    static APIError = FakeAPIError;
    chat = { completions: { create: mocks.create } };
  }
  return { default: FakeOpenAI };
});

vi.mock("@/lib/care/assistant", () => ({
  ASSISTANT_TOOLS: [],
  runAssistantTool: mocks.runAssistantTool,
}));

vi.mock("@/lib/data", () => ({
  getRepo: () => ({
    care: {},
    getCurrentUser: mocks.getCurrentUser,
    getStaffConsent: mocks.getStaffConsent,
  }),
}));

vi.mock("@/i18n/locale", () => ({ getLocale: mocks.getLocale }));

const user = { id: "u1", role: "pastor", church_id: "c1", locale: "en", email: null, display_name: "Pastor" };

async function* streamOf(...chunks: unknown[]) {
  for (const chunk of chunks) yield chunk;
}

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/assistant", () => {
  beforeEach(() => {
    process.env.THESYS_API_KEY = "test-key";
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.getStaffConsent.mockResolvedValue(true);
    mocks.getLocale.mockResolvedValue("zh-Hant");
    mocks.create.mockResolvedValue(streamOf({ choices: [{ delta: { content: "OK" } }] }));
    mocks.runAssistantTool.mockResolvedValue({ groups: [] });
  });

  afterEach(() => {
    delete process.env.THESYS_API_KEY;
  });

  it("rejects unauthenticated and unconsented staff before calling the LLM", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await post({ messages: [{ role: "user", content: "hi" }] })).status).toBe(401);

    mocks.getStaffConsent.mockResolvedValueOnce(false);
    const res = await post({ messages: [{ role: "user", content: "hi" }] });
    expect(res.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("scrubs PII from user turns only and passes request locale to tools", async () => {
    const toolChunk = {
      choices: [{ delta: { tool_calls: [{ index: 0, id: "tc1", function: { name: "list_care_groups", arguments: "{}" } }] } }],
    };
    mocks.create
      .mockResolvedValueOnce(streamOf(toolChunk))
      .mockResolvedValueOnce(streamOf({ choices: [{ delta: { content: "Done" } }] }));

    const res = await post({
      messages: [
        { role: "user", content: "Contact me at 9123 4567 or chan@example.com" },
        { role: "assistant", content: "TextCard({text: \"call 9123 4567\"})" },
        { role: "user", content: "Who needs attention?" },
      ],
    });
    await res.text();
    expect(res.status).toBe(200);

    const sent = mocks.create.mock.calls[0]?.[0].messages as Array<{ role: string; content: string }>;
    const userTexts = sent.filter((m) => m.role === "user").map((m) => m.content);
    expect(userTexts[0]).not.toContain("9123 4567");
    expect(userTexts[0]).not.toContain("chan@example.com");
    const assistantTurn = sent.find((m) => m.role === "assistant");
    expect(assistantTurn?.content).toContain("9123 4567");

    expect(mocks.runAssistantTool).toHaveBeenCalledWith("list_care_groups", "{}", user, expect.anything(), "zh-Hant");
  });

  it("returns non-200 status when the gateway rejects the initial request", async () => {
    const ApiErrorCtor = (OpenAI as unknown as { APIError: new (s: number, b: unknown, m?: string) => Error })
      .APIError;
    mocks.create.mockRejectedValueOnce(new ApiErrorCtor(401, { message: "Invalid API key" }, "Invalid API key"));
    const res = await post({ messages: [{ role: "user", content: "hi" }] });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid API key" });
  });
});
