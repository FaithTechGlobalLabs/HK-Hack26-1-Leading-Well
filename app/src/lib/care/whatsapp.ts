import { createHmac, timingSafeEqual } from "node:crypto";

export const WHATSAPP_TEXT_MAX = 1000;
export const WHATSAPP_LINK_CODE_TTL_MS = 10 * 60 * 1000;
export const WHATSAPP_REPLY_TIMEOUT_MS = 8000;

export const COMMAND_TOKENS = {
  note: ["NOTE", "記錄"],
  flag: ["FLAG", "關注"],
  link: "LINK",
  unlink: "UNLINK",
} as const;

export const WHATSAPP_REQUIRED_ENV = [
  "WHATSAPP_VERIFY_TOKEN",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
] as const;

export interface WhatsAppWebhookConfig {
  verifyToken: string;
  appSecret: string;
  accessToken: string;
  phoneNumberId: string;
}

export function whatsappWebhookConfig(env: Record<string, string | undefined> = process.env): WhatsAppWebhookConfig | null {
  const verifyToken = env.WHATSAPP_VERIFY_TOKEN?.trim();
  const appSecret = env.WHATSAPP_APP_SECRET?.trim();
  const accessToken = env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!verifyToken || !appSecret || !accessToken || !phoneNumberId) return null;
  return { verifyToken, appSecret, accessToken, phoneNumberId };
}

export function isWhatsAppConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return whatsappWebhookConfig(env) !== null;
}

export function whatsappBotPhoneDigits(env: Record<string, string | undefined> = process.env): string | null {
  const digits = (env.WHATSAPP_BOT_PHONE ?? "").replace(/\D/g, "");
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : null;
}

export type LeaderCommand =
  | { kind: "note" | "flag"; groupCode: string; text: string }
  | { kind: "link"; code: string }
  | { kind: "unlink" };

const GROUP_CODE_RE = /^[A-Z2-7]{6}$/;
const LINK_CODE_RE = /^[A-Z0-9]{6,10}$/;
const B32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const DEFAULT_GROUP_CODE_SALT = "leading-well-whatsapp-group-code-v1";

/**
 * Deterministic grammar, no LLM:
 * - NOTE|記錄 <groupCode> <text (1..1000 chars)>
 * - FLAG|關注 <groupCode> <text (1..1000 chars)>
 * - LINK <6-10 char alphanumeric code> (binds sender phone; handled before active-binding lookup)
 * - UNLINK (revokes caller's bindings)
 */
export function parseLeaderCommand(raw: unknown): LeaderCommand | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const tokens = trimmed.split(/\s+/);
  const head = tokens[0];

  if (tokens.length === 1 && head.toUpperCase() === COMMAND_TOKENS.unlink) {
    return { kind: "unlink" };
  }
  if (head.toUpperCase() === COMMAND_TOKENS.link) {
    if (tokens.length !== 2) return null;
    const code = tokens[1].toUpperCase();
    return LINK_CODE_RE.test(code) ? { kind: "link", code } : null;
  }

  const kind = head === "記錄" || head.toUpperCase() === "NOTE"
    ? "note"
    : head === "關注" || head.toUpperCase() === "FLAG"
      ? "flag"
      : null;
  if (!kind) return null;
  if (tokens.length < 3) return null;

  const groupCode = tokens[1].toUpperCase();
  if (!GROUP_CODE_RE.test(groupCode)) return null;

  // Preserve interior spacing of the body after the first two tokens.
  const bodyMatch = trimmed.match(/^\S+\s+\S+\s+([\s\S]+)$/);
  const body = bodyMatch?.[1]?.trim() ?? "";
  if (!body || body.length > WHATSAPP_TEXT_MAX) return null;
  return { kind, groupCode, text: body };
}

export function groupCodeForId(groupId: string, salt?: string): string {
  const key = salt ?? process.env.WHATSAPP_GROUP_CODE_SALT ?? process.env.WHATSAPP_APP_SECRET ?? DEFAULT_GROUP_CODE_SALT;
  const digest = createHmac("sha256", key).update(groupId, "utf8").digest();
  let code = "";
  for (let i = 0; i < 6; i++) {
    const bit = i * 5;
    const window16 = (digest[bit >> 3] << 8) | digest[(bit >> 3) + 1];
    code += B32_ALPHABET[(window16 >> (11 - (bit % 8))) & 31];
  }
  return code;
}

export function constantTimeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function verifySignature256(rawBody: string, signatureHeader: string | null | undefined, appSecret: string): boolean {
  if (typeof signatureHeader !== "string" || !appSecret) return false;
  const match = signatureHeader.trim().match(/^sha256=([0-9a-f]{64})$/i);
  if (!match) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex"), "hex");
  const actual = Buffer.from(match[1].toLowerCase(), "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function verifyVerifyToken(provided: string | null | undefined, expected: string): boolean {
  if (typeof provided !== "string" || !provided || !expected) return false;
  return constantTimeEquals(provided, expected);
}

export function normalizePhoneE164(input: string): string | null {
  const compact = input.trim().replace(/[\s()-]/g, "");
  const withPlus = compact.startsWith("+") ? compact : `+${compact}`;
  return /^\+[1-9]\d{6,14}$/.test(withPlus) ? withPlus : null;
}

export function isGroupCode(value: string): boolean {
  return GROUP_CODE_RE.test(value);
}

export interface SendWhatsAppReplyInput {
  to: string;
  body: string;
  accessToken: string;
  phoneNumberId: string;
}

export function whatsappMessagesUrl(phoneNumberId: string): string {
  return `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
}

export async function sendWhatsAppTextReply(
  input: SendWhatsAppReplyInput,
  fetchImpl?: typeof fetch,
): Promise<boolean> {
  if (!input.accessToken || !input.phoneNumberId || !input.to || !input.body) return false;
  const doFetch = fetchImpl ?? globalThis.fetch;
  try {
    const res = await doFetch(whatsappMessagesUrl(input.phoneNumberId), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: input.to,
        type: "text",
        text: { body: input.body },
      }),
      signal: AbortSignal.timeout(WHATSAPP_REPLY_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}
