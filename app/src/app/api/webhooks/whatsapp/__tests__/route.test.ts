import { createHmac } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../../../../../messages/en.json";
import { GET, POST } from "../route";
import { GET as healthGET } from "../../../health/route";
import { getRepo } from "@/lib/data";
import { resetDemoDb } from "@/lib/data/demo";
import { issueWhatsAppLinkCode } from "@/lib/care/service";
import { groupCodeForId, whatsappWebhookConfig, WHATSAPP_REQUIRED_ENV } from "@/lib/care/whatsapp";
import { HELPLINES } from "@/lib/helplines";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";

process.env.DEMO_DATA_FILE = path.join(os.tmpdir(), `whatsapp-route-${process.pid}.json`);

const t = createTranslator({ locale: "en", messages: enMessages, namespace: "whatsapp" });
const tFor = (key: string, values?: Record<string, string>) => t(key as never, values as never);
const URL_BASE = "http://localhost/api/webhooks/whatsapp";

const ENV = {
  WHATSAPP_VERIFY_TOKEN: "test-verify-token",
  WHATSAPP_APP_SECRET: "test-app-secret",
  WHATSAPP_ACCESS_TOKEN: "test-access-token",
  WHATSAPP_PHONE_NUMBER_ID: "1234567890",
  WHATSAPP_GROUP_CODE_SALT: "test-group-salt",
} as const;

let fetchMock: ReturnType<typeof vi.fn>;

function clearEnv() {
  for (const k of Object.keys(process.env)) {
    if (k.startsWith("WHATSAPP_")) delete process.env[k];
  }
}

function configureEnv() {
  for (const [k, v] of Object.entries(ENV)) process.env[k] = v;
}

function sign(raw: string, secret: string = ENV.WHATSAPP_APP_SECRET): string {
  return `sha256=${createHmac("sha256", secret).update(raw, "utf8").digest("hex")}`;
}

function postRaw(raw: string, signature: string | null = sign(raw)): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (signature !== null) headers["x-hub-signature-256"] = signature;
  return POST(new Request(URL_BASE, { method: "POST", headers, body: raw }));
}

interface MetaMessage {
  id: string;
  from: string;
  body: string;
  type?: string;
}

function metaPayload(messages: MetaMessage[]) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "waba-test",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "85200000000", phone_number_id: ENV.WHATSAPP_PHONE_NUMBER_ID },
              messages: messages.map((m) => ({
                from: m.from,
                id: m.id,
                timestamp: "1790000000",
                type: m.type ?? "text",
                ...((m.type ?? "text") === "text" ? { text: { body: m.body } } : {}),
              })),
            },
          },
        ],
      },
    ],
  };
}

function postMeta(messages: MetaMessage[]) {
  const raw = JSON.stringify(metaPayload(messages));
  return postRaw(raw);
}

function sentReplies(): Array<{ to: string; body: string }> {
  return fetchMock.mock.calls.map((call) => {
    const init = (call as unknown as [string, RequestInit])[1];
    const parsed = JSON.parse(String(init.body)) as { to: string; text: { body: string } };
    return { to: parsed.to, body: parsed.text.body };
  });
}

async function groupEvidence(groupId = "group-demo") {
  return getRepo().care!.listGroupEvidence(groupId);
}

async function seedLeaderAndLinkOnRoute(opts: { userId?: string; groupId?: string; from?: string } = {}) {
  const userId = opts.userId ?? "user-leader";
  const groupId = opts.groupId ?? "group-demo";
  const from = opts.from ?? "85291234567";
  const repo = getRepo();
  const leader = (await repo.getUserById!(userId))!;
  await repo.acceptStaffConsent!(leader, PILOT_CONSENT_VERSION);
  const issued = await issueWhatsAppLinkCode(leader, groupId, repo);
  fetchMock.mockClear();
  const res = await postMeta([{ id: `wamid.link.${from}`, from, body: `LINK ${issued.code}` }]);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ received: true, processed: 1 });
  return { code: groupCodeForId(groupId), from, issued };
}

beforeEach(() => {
  process.env.DEMO_DATA_FILE = path.join(os.tmpdir(), `whatsapp-route-${process.pid}.json`);
  clearEnv();
  resetDemoDb();
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ messages: [{ id: "wamid.out" }] }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearEnv();
});

describe("WhatsApp webhook when env is unset (default demo/self-hosted state)", () => {
  it("returns 503 not_configured for GET and POST with zero signature bypass, zero writes and zero outbound fetch", async () => {
    expect(WHATSAPP_REQUIRED_ENV).toHaveLength(4);
    expect(whatsappWebhookConfig()).toBeNull();
    const before = (await groupEvidence()).length;

    const getRes = GET(new Request(`${URL_BASE}?hub.mode=subscribe&hub.verify_token=anything&hub.challenge=challenge-123`));
    expect(getRes.status).toBe(503);
    expect(await getRes.json()).toEqual({ ok: false, reason: "not_configured" });

    const validRaw = JSON.stringify(metaPayload([{ id: "wamid.unset", from: "85291234567", body: "NOTE ABC234 hello" }]));
    for (const raw of [validRaw, "{not json"]) {
      const postRes = await postRaw(raw, sign(raw, "any-secret"));
      expect(postRes.status).toBe(503);
      expect(await postRes.json()).toEqual({ ok: false, reason: "not_configured" });
    }
    const unsignedPost = await postRaw(validRaw, null);
    expect(unsignedPost.status).toBe(503);

    expect(fetchMock).not.toHaveBeenCalled();
    expect((await groupEvidence()).length).toBe(before);
  });

  it("leaves /api/health unaffected whether WhatsApp env is set or not", async () => {
    const unsetHealth = healthGET();
    expect(unsetHealth.status).toBe(200);
    expect(await unsetHealth.json()).toMatchObject({ ok: true, storage: "demo" });

    configureEnv();
    const setHealth = healthGET();
    expect(setHealth.status).toBe(200);
    expect(await setHealth.json()).toMatchObject({ ok: true, storage: "demo" });
  });
});

describe("WhatsApp webhook GET verification when configured", () => {
  beforeEach(() => configureEnv());

  it("echoes hub.challenge on matching verify token and returns 403 otherwise", async () => {
    const ok = GET(new Request(`${URL_BASE}?hub.mode=subscribe&hub.verify_token=${ENV.WHATSAPP_VERIFY_TOKEN}&hub.challenge=challenge-abc`));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toContain("text/plain");
    expect(await ok.text()).toBe("challenge-abc");

    for (const qs of [
      "hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=challenge-abc",
      "hub.mode=subscribe&hub.challenge=challenge-abc",
      "hub.mode=subscribe&hub.verify_token=test-verify-token",
      "hub.verify_token=test-verify-token&hub.challenge=challenge-abc",
    ]) {
      const denied = GET(new Request(`${URL_BASE}?${qs}`));
      expect(denied.status).toBe(403);
      expect(await denied.json()).toEqual({ ok: false });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("WhatsApp webhook POST authentication and payload handling when configured", () => {
  beforeEach(() => configureEnv());

  it("returns 401 on missing/bad signature before parsing, 400 on malformed JSON, and ignores non-text/status events", async () => {
    const before = (await groupEvidence()).length;
    const body = JSON.stringify(metaPayload([{ id: "wamid.sig", from: "85291234567", body: "NOTE ABC234 hi" }]));

    expect((await postRaw(body, null)).status).toBe(401);
    expect((await postRaw(body, sign(body, "wrong-app-secret"))).status).toBe(401);
    expect((await postRaw(`${body} `, sign(body))).status).toBe(401);
    expect((await postRaw(body, "sha256=" + "0".repeat(64))).status).toBe(401);
    expect((await postRaw(body, "not-a-signature")).status).toBe(401);

    const malformed = "{not valid json";
    const badJson = await postRaw(malformed);
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toEqual({ ok: false, reason: "invalid_json" });

    for (const ignored of [
      { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { statuses: [{ id: "wamid.s1", status: "delivered" }] } }] }] },
      metaPayload([{ id: "wamid.img", from: "85291234567", body: "ignored", type: "image" }]),
      { object: "whatsapp_business_account", entry: [] },
      { hello: "world" },
    ]) {
      const res = await postRaw(JSON.stringify(ignored));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ received: true });
    }

    expect(fetchMock).not.toHaveBeenCalled();
    expect((await groupEvidence()).length).toBe(before);
  });

  it("LINK then NOTE with WhatsApp-formatted PII: stores scrubbed care_note, replies via Graph API, and stays idempotent on 5 retries", async () => {
    const { code, from } = await seedLeaderAndLinkOnRoute();
    expect(sentReplies()).toEqual([{ to: "+85291234567", body: tFor("linkSuccess") }]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://graph.facebook.com/v21.0/${ENV.WHATSAPP_PHONE_NUMBER_ID}/messages`);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-access-token");
    expect(init.signal).toBeInstanceOf(AbortSignal);

    fetchMock.mockClear();
    const raw = JSON.stringify(
      metaPayload([{ id: "wamid.route.note", from, body: `NOTE ${code} Call 9123 4567 or whatsapp +852 9876 5432 or wa.me/85291234567` }]),
    );
    for (let i = 0; i < 5; i++) {
      const res = await postRaw(raw);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ received: true, processed: 1 });
    }

    const rows = (await groupEvidence()).filter((e) => e.dedupeKey === "whatsapp:wamid.route.note");
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("care_note");
    if (rows[0].kind === "care_note") {
      expect(rows[0].shareWithPastor).toBe(false);
      expect(rows[0].body).toContain("[phone]");
      expect(rows[0].body).toContain("[contact]");
      expect(rows[0].body).not.toContain("9123 4567");
      expect(rows[0].body).not.toContain("9876 5432");
      expect(rows[0].body).not.toContain("wa.me/852");
    }

    const replies = sentReplies();
    expect(replies).toHaveLength(5);
    for (const r of replies) expect(r.to).toBe("+85291234567");
    const reviewUrl = "http://localhost:3000/leader/care/group-demo";
    expect(replies[0].body).toBe(tFor("saved", { url: reviewUrl }));
    for (const r of replies.slice(1)) expect(r.body).toBe(tFor("alreadyRecorded", { url: reviewUrl }));
    for (const r of replies) expect(r.body).not.toContain("9123 4567");
  });

  it("FLAG and crisis-in-NOTE create open support_requests, with HK helplines first on both crisis replies", async () => {
    const { code, from } = await seedLeaderAndLinkOnRoute();
    fetchMock.mockClear();

    const flagRes = await postMeta([{ id: "wamid.route.flag", from, body: `FLAG ${code} Family needs help, call 9123 4567` }]);
    expect(flagRes.status).toBe(200);
    const flagRow = (await groupEvidence()).find((e) => e.dedupeKey === "whatsapp:wamid.route.flag");
    expect(flagRow?.kind).toBe("support_request");
    if (flagRow?.kind === "support_request") {
      expect(flagRow.status).toBe("open");
      expect(flagRow.message).toContain("[phone]");
      expect(flagRow.message).not.toContain("9123 4567");
    }

    fetchMock.mockClear();
    const crisisRaw = JSON.stringify(
      metaPayload([{ id: "wamid.route.crisis", from, body: `NOTE ${code} don't want to live anymore 9123 4567` }]),
    );
    const first = await postRaw(crisisRaw);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true, processed: 1 });

    const crisisRows = (await groupEvidence()).filter((e) => e.dedupeKey === "whatsapp:wamid.route.crisis");
    expect(crisisRows).toHaveLength(1);
    expect(crisisRows[0].kind).toBe("support_request");
    if (crisisRows[0].kind === "support_request") {
      expect(crisisRows[0].status).toBe("open");
      expect(crisisRows[0].message).not.toContain("9123 4567");
    }

    const retry = await postRaw(crisisRaw);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ received: true, processed: 1 });
    expect((await groupEvidence()).filter((e) => e.dedupeKey === "whatsapp:wamid.route.crisis")).toHaveLength(1);

    const replies = sentReplies();
    expect(replies).toHaveLength(2);
    const assertHelplinesFirst = (body: string, confirmation: string) => {
      expect(body.startsWith(tFor("crisisHeader"))).toBe(true);
      let lastHelpline = -1;
      for (const h of HELPLINES) {
        const idx = body.indexOf(h.phone);
        expect(idx).toBeGreaterThan(0);
        lastHelpline = Math.max(lastHelpline, idx);
      }
      expect(body.indexOf(confirmation)).toBeGreaterThan(lastHelpline);
    };
    assertHelplinesFirst(replies[0].body, tFor("crisisSaved"));
    assertHelplinesFirst(replies[1].body, tFor("crisisAlreadyRecorded"));
    expect(replies[0].body).not.toContain("9123 4567");
  });

  it("refuses unbound senders and cross-owner group codes with polite non-echoing replies and 0 evidence writes", async () => {
    const repo = getRepo();
    const leader2 = (await repo.getUserById!("user-leader-2"))!;
    await repo.acceptStaffConsent!(leader2, PILOT_CONSENT_VERSION);
    const { code: ownCode2, from: phone2 } = await seedLeaderAndLinkOnRoute({
      userId: "user-leader-2",
      groupId: "group-demo-2",
      from: "85292345678",
    });
    fetchMock.mockClear();
    const leaderGroupBefore = (await groupEvidence("group-demo")).length;

    const cross = await postMeta([{ id: "wamid.route.cross", from: phone2, body: `NOTE ${groupCodeForId("group-demo")} cross owner secret 9123 4567` }]);
    expect(cross.status).toBe(200);
    expect(await cross.json()).toEqual({ received: true, processed: 1 });
    expect(sentReplies()).toEqual([{ to: "+85292345678", body: tFor("groupRefused") }]);
    expect((await groupEvidence("group-demo")).length).toBe(leaderGroupBefore);

    fetchMock.mockClear();
    const own = await postMeta([{ id: "wamid.route.own", from: phone2, body: `NOTE ${ownCode2} own group note` }]);
    expect(own.status).toBe(200);
    expect(sentReplies()[0].body).toBe(tFor("saved", { url: "http://localhost:3000/leader/care/group-demo-2" }));

    fetchMock.mockClear();
    const allBefore = (await repo.care!.listChurchEvidence("church-demo")).length;
    for (const [i, body] of [
      `NOTE ${ownCode2} hello 9123 4567`,
      `FLAG ${ownCode2} don't want to live`,
      "freeform message",
    ].entries()) {
      const res = await postMeta([{ id: `wamid.route.unbound.${i}`, from: "85290000000", body }]);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ received: true, processed: 1 });
    }
    expect((await repo.care!.listChurchEvidence("church-demo")).length).toBe(allBefore);
    const replies = sentReplies();
    expect(replies).toHaveLength(3);
    for (const r of replies) {
      expect(r.body).not.toContain("9123 4567");
      expect(r.body).not.toContain("hello");
      expect(r.body).not.toContain("freeform");
    }
  });
});
