import OpenAI from "openai";
import { z } from "zod";
import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";
import { getLocale } from "@/i18n/locale";
import { ASSISTANT_TOOLS, runAssistantTool } from "@/lib/care/assistant";
import { getRepo } from "@/lib/data";
import { scrubPII } from "@/lib/engine/pii";
import spec from "@/lib/openui.spec.json";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { promptOptions } from "@/lib/prompt-options";

export const dynamic = "force-dynamic";

const GATEWAY_URL = "https://api.thesys.dev/v1";
const MODEL = process.env.OPENUI_MODEL || "google/gemini-4-hydrogen-free";
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 40;
const MAX_CONTENT_CHARS = 8000;
const MAX_TOOL_ROUNDS = 4;

const PRESENTATION_RULES = `

Presentation rules for care answers:
- Open with one short sentence answering the question, then group the detail into Card blocks with a heading that includes the item count (for example, "Open Follow-ups (1)").
- Show severity and status as Tag components (Crisis, Concern, Watch, Open, Overdue, Steady), not as plain words in a sentence.
- Use Callout for safety flags, Steps for recommended next actions, and Table for records with three or more attributes.
- Use FollowUpBlock for suggested follow-up questions.
- Keep prose brief and specific; never output raw markdown tables or code fences.`;

const SYSTEM_PROMPT = generateSystemPrompt({ library: spec as LibrarySpec, promptOptions }) + PRESENTATION_RULES;

interface ClientMessage {
  role: "user" | "assistant";
  content: string;
}

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.union([
          z.string(),
          z.null(),
          z.array(z.object({ type: z.literal("text"), text: z.string() })),
        ]),
      }),
    )
    .min(1)
    .max(MAX_MESSAGES),
});

function parseMessages(raw: unknown): ClientMessage[] | null {
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return null;
  const messages: ClientMessage[] = parsed.data.messages.map((message) => ({
    role: message.role,
    content:
      typeof message.content === "string"
        ? message.content
        : Array.isArray(message.content)
          ? message.content.map((part) => part.text).join("")
          : "",
  }));
  if (messages.some((message) => message.content.length > MAX_CONTENT_CHARS)) return null;
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) return null;
  return messages.filter((message) => message.content.trim().length > 0);
}

function errorInfo(error: unknown) {
  if (error instanceof OpenAI.APIError) {
    const payload = (error.error ?? {}) as { message?: unknown; type?: unknown; code?: unknown };
    return {
      message:
        (typeof payload.message === "string" && payload.message) ||
        error.message ||
        "The assistant request failed.",
      type: (typeof payload.type === "string" && payload.type) || error.type || "api_error",
      code: typeof payload.code === "number" ? payload.code : (error.status ?? 502),
    };
  }
  return { message: "The assistant request failed.", type: "api_error", code: 502 };
}

export async function POST(request: Request) {
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!repo.care) {
    return Response.json({ error: "Care hub data is not available in this deployment." }, { status: 503 });
  }
  if (repo.getStaffConsent && !(await repo.getStaffConsent(user, PILOT_CONSENT_VERSION))) {
    return Response.json({ error: "Consent required" }, { status: 403 });
  }
  const apiKey = process.env.THESYS_API_KEY;
  if (!apiKey) return Response.json({ error: "The assistant is not configured." }, { status: 503 });

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (rawBody.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const messages = parseMessages(payload);
  if (!messages) return Response.json({ error: "Invalid request" }, { status: 400 });
  const locale = await getLocale();

  const gateway = new OpenAI({ apiKey, baseURL: GATEWAY_URL });
  const encoder = new TextEncoder();
  const history: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.map((m) => (m.role === "user" ? { ...m, content: scrubPII(m.content).text } : m)),
  ];
  const createCompletion = () =>
    gateway.chat.completions.create(
      { model: MODEL, messages: history, tools: ASSISTANT_TOOLS, stream: true },
      { signal: request.signal },
    );

  let firstCompletion: Awaited<ReturnType<typeof createCompletion>>;
  try {
    firstCompletion = await createCompletion();
  } catch (error) {
    console.error("[assistant] initial request failed", error instanceof OpenAI.APIError ? error.status : "unknown");
    const status =
      error instanceof OpenAI.APIError && error.status >= 400 && error.status < 600 ? error.status : 502;
    return Response.json({ error: errorInfo(error).message }, { status });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (data: unknown) => {
        if (!closed) controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };
      const close = () => {
        if (closed) return;
        closed = true;
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      };
      const fail = (info: { message: string; type: string; code: number }) => {
        if (closed) return;
        send({ error: info });
        closed = true;
        controller.close();
      };

      try {
        let pending: Awaited<ReturnType<typeof createCompletion>> | null = firstCompletion;
        for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
          const completion = pending ?? (await createCompletion());
          pending = null;

          let content = "";
          let sawToolCalls = false;
          const toolCalls: OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall[] = [];

          for await (const chunk of completion) {
            const delta = chunk.choices[0]?.delta;
            if (delta?.tool_calls?.length) sawToolCalls = true;
            if (delta?.content) {
              content += delta.content;
              if (!sawToolCalls) send(chunk);
            }
            for (const part of delta?.tool_calls ?? []) {
              const index = part.index ?? 0;
              const current =
                toolCalls[index] ??
                (toolCalls[index] = { id: "", type: "function", function: { name: "", arguments: "" } });
              if (part.id) current.id = part.id;
              if (part.function?.name) current.function.name += part.function.name;
              if (part.function?.arguments) current.function.arguments += part.function.arguments;
            }
          }

          const calls = toolCalls.filter(Boolean);
          if (calls.length > 0) {
            history.push({ role: "assistant", content: content || null, tool_calls: calls });
            for (const call of calls) {
              const result = await runAssistantTool(call.function.name, call.function.arguments, user, repo, locale);
              history.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
            }
            continue;
          }

          close();
          return;
        }
        fail({
          message: "The assistant could not finish its request. Please try again.",
          type: "internal_server_error",
          code: 500,
        });
      } catch (error) {
        if (request.signal.aborted) {
          closed = true;
          try {
            controller.close();
          } catch {
            /* already closed */
          }
          return;
        }
        console.error("[assistant] request failed", error instanceof OpenAI.APIError ? error.status : "unknown");
        fail(errorInfo(error));
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
