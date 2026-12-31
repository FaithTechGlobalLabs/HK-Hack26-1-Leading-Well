import { createHmac } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  WHATSAPP_LINK_CODE_TTL_MS,
  WHATSAPP_REQUIRED_ENV,
  WHATSAPP_REPLY_TIMEOUT_MS,
  WHATSAPP_TEXT_MAX,
  constantTimeEquals,
  groupCodeForId,
  isGroupCode,
  isWhatsAppConfigured,
  normalizePhoneE164,
  parseLeaderCommand,
  sendWhatsAppTextReply,
  verifySignature256,
  verifyVerifyToken,
  whatsappBotPhoneDigits,
  whatsappMessagesUrl,
  whatsappWebhookConfig,
} from "../whatsapp";
import { buildDemoDb, normalizeDemoDb } from "../../data/demo";
import { REQUIRED_MIGRATIONS } from "../../pilot/preflight";

const secret = "test-app-secret";

function sign(raw: string, key = secret): string {
  return `sha256=${createHmac("sha256", key).update(raw, "utf8").digest("hex")}`;
}

describe("WhatsApp command parser", () => {
  it("parses NOTE, FLAG, Chinese aliases, LINK and UNLINK deterministically", () => {
    expect(parseLeaderCommand("NOTE ABC234 Brother Chan is tired")).toEqual({
      kind: "note",
      groupCode: "ABC234",
      text: "Brother Chan is tired",
    });
    expect(parseLeaderCommand("note abc234   Line one\nLine two  ")).toEqual({
      kind: "note",
      groupCode: "ABC234",
      text: "Line one\nLine two",
    });
    expect(parseLeaderCommand("記錄 ABC234 姊妹需要探訪")).toEqual({
      kind: "note",
      groupCode: "ABC234",
      text: "姊妹需要探訪",
    });
    expect(parseLeaderCommand("FLAG ABC234 Need pastor call")).toEqual({
      kind: "flag",
      groupCode: "ABC234",
      text: "Need pastor call",
    });
    expect(parseLeaderCommand("flag abc234 危險")).toEqual({ kind: "flag", groupCode: "ABC234", text: "危險" });
    expect(parseLeaderCommand("關注 ABC234 情緒低落")).toEqual({
      kind: "flag",
      groupCode: "ABC234",
      text: "情緒低落",
    });
    expect(parseLeaderCommand("link abcd1234")).toEqual({ kind: "link", code: "ABCD1234" });
    expect(parseLeaderCommand("  LINK   ZZ99YY  ")).toEqual({ kind: "link", code: "ZZ99YY" });
    expect(parseLeaderCommand("unlink")).toEqual({ kind: "unlink" });
    expect(parseLeaderCommand(" UNLINK ")).toEqual({ kind: "unlink" });
  });

  it("rejects freeform, missing/invalid codes, extra LINK tokens and oversized or empty bodies", () => {
    expect(parseLeaderCommand("Brother Chan is tired")).toBeNull();
    expect(parseLeaderCommand("NOTE")).toBeNull();
    expect(parseLeaderCommand("NOTE ABC234")).toBeNull();
    expect(parseLeaderCommand("NOTE ABC234   ")).toBeNull();
    expect(parseLeaderCommand("NOTE ABC12 body")).toBeNull();
    expect(parseLeaderCommand("NOTE ABC1234 body")).toBeNull();
    expect(parseLeaderCommand("NOTE ABC218 body")).toBeNull();
    expect(parseLeaderCommand("FLAG AB!234 body")).toBeNull();
    expect(parseLeaderCommand("PLEASE NOTE ABC234 hello")).toBeNull();
    expect(parseLeaderCommand("UNLINK NOW")).toBeNull();
    expect(parseLeaderCommand("LINK")).toBeNull();
    expect(parseLeaderCommand("LINK ABCDE")).toBeNull();
    expect(parseLeaderCommand("LINK ABCDEFGHIJK")).toBeNull();
    expect(parseLeaderCommand("LINK ABCD-12")).toBeNull();
    expect(parseLeaderCommand("LINK ABCD1234 extra")).toBeNull();
    expect(parseLeaderCommand("")).toBeNull();
    expect(parseLeaderCommand(null)).toBeNull();
    expect(parseLeaderCommand(42)).toBeNull();

    const maxBody = "x".repeat(WHATSAPP_TEXT_MAX);
    expect(parseLeaderCommand(`NOTE ABC234 ${maxBody}`)).toMatchObject({ kind: "note", text: maxBody });
    expect(parseLeaderCommand(`NOTE ABC234 ${maxBody}x`)).toBeNull();
  });
});

describe("WhatsApp group codes, signatures, tokens and phone numbers", () => {
  it("derives deterministic 6-char uppercase base32 codes salted by secret", () => {
    const code = groupCodeForId("group-demo", "test-salt");
    expect(code).toBe("QSX25P");
    expect(code).toMatch(/^[A-Z2-7]{6}$/);
    expect(isGroupCode(code)).toBe(true);
    expect(groupCodeForId("group-demo", "test-salt")).toBe(code);
    expect(groupCodeForId("group-demo-2", "test-salt")).not.toBe(code);
    expect(groupCodeForId("group-demo", "other-salt")).not.toBe(code);
    expect(isGroupCode("abc234")).toBe(false);
  });

  it("verifies x-hub-signature-256 with timing-safe comparison", () => {
    const raw = '{"entry":[{"changes":[]}]}';
    const sig = sign(raw);
    expect(verifySignature256(raw, sig, secret)).toBe(true);
    expect(verifySignature256(raw, sig.toUpperCase().replace("SHA256=", "sha256="), secret)).toBe(true);
    expect(verifySignature256(`${raw} `, sig, secret)).toBe(false);
    expect(verifySignature256(raw, sign(raw, "wrong-secret"), secret)).toBe(false);
    expect(verifySignature256(raw, sig.slice(0, -2), secret)).toBe(false);
    expect(verifySignature256(raw, `sha256=${"0".repeat(64)}`, secret)).toBe(false);
    expect(verifySignature256(raw, "deadbeef", secret)).toBe(false);
    expect(verifySignature256(raw, null, secret)).toBe(false);
    expect(verifySignature256(raw, sig, "")).toBe(false);
    expect(constantTimeEquals("abc", "abc")).toBe(true);
    expect(constantTimeEquals("abc", "abd")).toBe(false);
    expect(constantTimeEquals("abc", "abcd")).toBe(false);
  });

  it("verifies webhook verify token and requires all four env vars", () => {
    expect(verifyVerifyToken("verify-me", "verify-me")).toBe(true);
    expect(verifyVerifyToken("verify-me ", "verify-me")).toBe(false);
    expect(verifyVerifyToken(null, "verify-me")).toBe(false);
    expect(verifyVerifyToken("", "")).toBe(false);

    const env = {
      WHATSAPP_VERIFY_TOKEN: "test-verify-token",
      WHATSAPP_APP_SECRET: "test-app-secret",
      WHATSAPP_ACCESS_TOKEN: "test-access-token",
      WHATSAPP_PHONE_NUMBER_ID: "1234567890",
    };
    expect(WHATSAPP_REQUIRED_ENV).toHaveLength(4);
    expect(whatsappWebhookConfig(env)).toEqual({
      verifyToken: "test-verify-token",
      appSecret: "test-app-secret",
      accessToken: "test-access-token",
      phoneNumberId: "1234567890",
    });
    expect(isWhatsAppConfigured(env)).toBe(true);
    for (const key of WHATSAPP_REQUIRED_ENV) {
      expect(whatsappWebhookConfig({ ...env, [key]: undefined })).toBeNull();
      expect(isWhatsAppConfigured({ ...env, [key]: "   " })).toBe(false);
    }
  });

  it("normalizes E.164 phone numbers and bot wa.me digits", () => {
    expect(normalizePhoneE164("85291234567")).toBe("+85291234567");
    expect(normalizePhoneE164("+852 9123 4567")).toBe("+85291234567");
    expect(normalizePhoneE164("(852) 9123-4567")).toBe("+85291234567");
    expect(normalizePhoneE164("abc")).toBeNull();
    expect(normalizePhoneE164("+012345678")).toBeNull();
    expect(whatsappBotPhoneDigits({ WHATSAPP_BOT_PHONE: "+852 9000 1111" })).toBe("85290001111");
    expect(whatsappBotPhoneDigits({ WHATSAPP_BOT_PHONE: "+0123" })).toBeNull();
    expect(whatsappBotPhoneDigits({})).toBeNull();
    expect(WHATSAPP_LINK_CODE_TTL_MS).toBe(10 * 60 * 1000);
    expect(WHATSAPP_REPLY_TIMEOUT_MS).toBe(8000);
  });
});

describe("WhatsApp outbound transport (stubbed fetch only, zero real network)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs Graph API message with bearer auth and timeout signal when fetchImpl is injected", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    const ok = await sendWhatsAppTextReply(
      { to: "+85291112222", body: "Saved", accessToken: "test-access-token", phoneNumberId: "1234567890" },
      fetchMock as unknown as typeof fetch,
    );
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://graph.facebook.com/v21.0/1234567890/messages");
    expect(url).toBe(whatsappMessagesUrl("1234567890"));
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-access-token");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init.body))).toEqual({
      messaging_product: "whatsapp",
      to: "+85291112222",
      type: "text",
      text: { body: "Saved" },
    });
  });

  it("uses stubbed global fetch, never calls fetch without token/phone id, and swallows network errors", async () => {
    const stub = vi.fn(async () => new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", stub);

    expect(await sendWhatsAppTextReply({ to: "+85291112222", body: "hi", accessToken: "", phoneNumberId: "123" })).toBe(false);
    expect(await sendWhatsAppTextReply({ to: "+85291112222", body: "hi", accessToken: "test-access-token", phoneNumberId: "" })).toBe(false);
    expect(stub).not.toHaveBeenCalled();

    expect(await sendWhatsAppTextReply({ to: "+85291112222", body: "hi", accessToken: "test-access-token", phoneNumberId: "123" })).toBe(true);
    expect(stub).toHaveBeenCalledTimes(1);

    stub.mockRejectedValueOnce(new Error("network down"));
    expect(await sendWhatsAppTextReply({ to: "+85291112222", body: "hi", accessToken: "test-access-token", phoneNumberId: "123" })).toBe(false);

    stub.mockResolvedValueOnce(new Response("bad", { status: 400 }));
    expect(await sendWhatsAppTextReply({ to: "+85291112222", body: "hi", accessToken: "test-access-token", phoneNumberId: "123" })).toBe(false);
  });
});

describe("WhatsApp binding migration SQL contract (text inspection only, never executed)", () => {
  const migrationFile = "20261231000000_whatsapp_leader_bindings.sql";
  const sqlRaw = fs.readFileSync(path.resolve(__dirname, `../../../../supabase/migrations/${migrationFile}`), "utf8");
  const sql = sqlRaw.replace(/--.*$/gm, "");

  it("creates whatsapp_leader_bindings with E.164, state check and partial unique indexes", () => {
    expect(sql).toMatch(/create table whatsapp_leader_bindings\s*\(/i);
    expect(sql).toMatch(/user_id uuid not null references auth\.users \(id\) on delete cascade/i);
    expect(sql).toMatch(/church_id uuid not null references churches \(id\) on delete cascade/i);
    expect(sql).toMatch(/phone_e164 ~ '\^\\\+\[1-9\]\[0-9\]\{6,14\}\$'/i);
    expect(sql).toContain("constraint whatsapp_leader_bindings_state_check check");
    const uniqueIndexes = sql.match(/create unique index whatsapp_leader_bindings_[a-z_]+_idx/gi) ?? [];
    expect(uniqueIndexes).toHaveLength(3);
    expect(sql).toMatch(/\(phone_e164\)\s*where revoked_at is null and phone_e164 is not null/i);
    expect(sql).toMatch(/\(user_id\)\s*where revoked_at is null and phone_e164 is not null/i);
    expect(sql).toMatch(/\(pending_code\)\s*where pending_code is not null and revoked_at is null/i);
  });

  it("enables deny-default RLS with zero client policies and revokes anon/authenticated access", () => {
    expect(sql).toMatch(/alter table whatsapp_leader_bindings enable row level security;/i);
    expect(sql).toMatch(/revoke all on table public\.whatsapp_leader_bindings from anon, authenticated;/i);
    expect(sql.match(/create\s+policy/gi) ?? []).toHaveLength(0);
    expect(sql.match(/grant\s+/gi) ?? []).toHaveLength(0);
  });

  it("is append-only (newest migration filename) and tracked in REQUIRED_MIGRATIONS", () => {
    const migrationsDir = path.resolve(__dirname, "../../../../supabase/migrations");
    const all = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
    expect(all[all.length - 1]).toBe(migrationFile);
    expect(REQUIRED_MIGRATIONS[REQUIRED_MIGRATIONS.length - 1]).toEqual({
      version: "20261231000000",
      file: migrationFile,
    });
  });
});

describe("Demo DB v8 to v9 normalization", () => {
  it("normalizeDemoDb upgrades version and defaults missing whatsappBindings to [] without dropping data", () => {
    const base = buildDemoDb();
    const legacy = { ...base, version: 8 } as Record<string, unknown>;
    delete legacy.whatsappBindings;
    const normalized = normalizeDemoDb(legacy as unknown as Parameters<typeof normalizeDemoDb>[0]);
    expect(normalized.version).toBe(9);
    expect(normalized.whatsappBindings).toEqual([]);
    expect(normalized.groups).toHaveLength(base.groups.length);
    expect(normalized.evidence.length).toBe(base.evidence.length);
  });

  it("load() reads a v8 JSON file without whatsappBindings and persists normalized v9 to disk", async () => {
    const prevFile = process.env.DEMO_DATA_FILE;
    const tmpFile = path.join(os.tmpdir(), `whatsapp-v8-migrate-${process.pid}-${Date.now()}.json`);
    try {
      const legacy = { ...buildDemoDb(), version: 8 } as Record<string, unknown>;
      delete legacy.whatsappBindings;
      fs.writeFileSync(tmpFile, JSON.stringify(legacy));
      process.env.DEMO_DATA_FILE = tmpFile;
      vi.resetModules();
      const fresh = await import("../../data/demo");
      const repo = new fresh.DemoRepo();
      // Trigger load() through a public repo call.
      const groups = await repo.listGroups({ id: "user-leader", email: null, role: "leader", church_id: "church-demo", display_name: "L", locale: "en" });
      expect(groups.length).toBeGreaterThan(0);
      const onDisk = JSON.parse(fs.readFileSync(tmpFile, "utf8")) as { version: number; whatsappBindings: unknown };
      expect(onDisk.version).toBe(9);
      expect(onDisk.whatsappBindings).toEqual([]);
      expect(await repo.care.getActiveWhatsAppBindingByPhone("+85291112222")).toBeNull();
    } finally {
      if (prevFile === undefined) delete process.env.DEMO_DATA_FILE;
      else process.env.DEMO_DATA_FILE = prevFile;
      fs.rmSync(tmpFile, { force: true });
      vi.resetModules();
    }
  });
});
