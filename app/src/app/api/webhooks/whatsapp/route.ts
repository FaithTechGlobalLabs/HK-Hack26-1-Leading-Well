import { ingestWhatsAppLeaderMessage } from "@/lib/care/service";
import {
  normalizePhoneE164,
  sendWhatsAppTextReply,
  verifySignature256,
  verifyVerifyToken,
  whatsappWebhookConfig,
} from "@/lib/care/whatsapp";
import { getRepo } from "@/lib/data";
import { SupabaseRepo } from "@/lib/data/supabase";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NOT_CONFIGURED = { ok: false, reason: "not_configured" } as const;

interface MetaTextMessage {
  id: string;
  from: string;
  body: string;
}

function extractTextMessages(payload: unknown): MetaTextMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const entry = (payload as { entry?: unknown }).entry;
  if (!Array.isArray(entry)) return [];
  const out: MetaTextMessage[] = [];
  for (const e of entry) {
    const changes = (e as { changes?: unknown } | null)?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      const messages = (c as { value?: { messages?: unknown } } | null)?.value?.messages;
      if (!Array.isArray(messages)) continue;
      for (const m of messages) {
        if (!m || typeof m !== "object") continue;
        const msg = m as { type?: unknown; id?: unknown; from?: unknown; text?: { body?: unknown } };
        if (
          msg.type === "text" &&
          typeof msg.id === "string" &&
          msg.id.length > 0 &&
          typeof msg.from === "string" &&
          typeof msg.text?.body === "string"
        ) {
          out.push({ id: msg.id, from: msg.from, body: msg.text.body });
        }
      }
    }
  }
  return out;
}

export function GET(req: Request) {
  const cfg = whatsappWebhookConfig();
  if (!cfg) return Response.json(NOT_CONFIGURED, { status: 503 });
  const sp = new URL(req.url).searchParams;
  const challenge = sp.get("hub.challenge");
  if (sp.get("hub.mode") === "subscribe" && challenge !== null && verifyVerifyToken(sp.get("hub.verify_token"), cfg.verifyToken)) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return Response.json({ ok: false }, { status: 403 });
}

export async function POST(req: Request) {
  const cfg = whatsappWebhookConfig();
  if (!cfg) return Response.json(NOT_CONFIGURED, { status: 503 });

  const raw = await req.text();
  if (!verifySignature256(raw, req.headers.get("x-hub-signature-256"), cfg.appSecret)) {
    return new Response(null, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, reason: "invalid_json" }, { status: 400 });
  }

  const messages = extractTextMessages(payload);
  if (messages.length === 0) return Response.json({ received: true }, { status: 200 });

  // Webhook has no user cookie; service-role reads are authorized in ingestWhatsAppLeaderMessage by binding + ownedGroup + consent.
  const repo = supabaseConfigured() ? new SupabaseRepo(createSupabaseServiceClient()) : getRepo();
  let processed = 0;
  for (const msg of messages) {
    const to = normalizePhoneE164(msg.from);
    if (!to) continue;
    try {
      // Await ingest and reply synchronously: serverless platforms freeze work after the response.
      const result = await ingestWhatsAppLeaderMessage({ messageId: msg.id, fromPhoneE164: msg.from, text: msg.body }, repo);
      processed++;
      await sendWhatsAppTextReply({
        to,
        body: result.reply,
        accessToken: cfg.accessToken,
        phoneNumberId: cfg.phoneNumberId,
      });
    } catch {
      console.error("whatsapp_webhook_ingest_error");
    }
  }
  return Response.json({ received: true, processed }, { status: 200 });
}
