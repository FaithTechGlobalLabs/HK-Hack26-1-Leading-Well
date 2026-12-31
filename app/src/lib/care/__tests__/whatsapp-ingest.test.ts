import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../../../messages/en.json";
import zhMessages from "../../../../messages/zh-Hant.json";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import { ingestWhatsAppLeaderMessage, issueWhatsAppLinkCode, getWhatsAppLinkPanelData, revokeWhatsAppLink } from "../service";
import { AccessError } from "../../services";
import { groupCodeForId } from "../whatsapp";
import { defaultCareRecordTitle } from "../text";
import { projectForViewer, type CareViewer } from "../privacy";
import type { CareNoteEvidence, CheckinEvidence, PrayerEvidence, SupportRequestEvidence } from "../types";
import { HELPLINES } from "../../helplines";
import { PILOT_CONSENT_VERSION } from "../../pilot/consent";

process.env.DEMO_DATA_FILE = path.join(os.tmpdir(), `whatsapp-ingest-${process.pid}.json`);

const t = createTranslator({ locale: "en", messages: enMessages, namespace: "whatsapp" });
const t0 = "2026-12-31T04:00:00.000Z";
const phone1 = "+85291234567";
const phone2 = "+85292345678";
const leaderGroupId = "group-demo";
const otherGroupId = "group-demo-2";

const tFor = (key: string, values?: Record<string, string>) => t(key as never, values as never);

async function seedLeader(opts: { userId?: string; groupId?: string; phone?: string; consent?: boolean; messageId?: string } = {}) {
  const repo = new DemoRepo();
  const userId = opts.userId ?? "user-leader";
  const groupId = opts.groupId ?? leaderGroupId;
  const phone = opts.phone ?? phone1;
  const leader = (await repo.getUserById(userId))!;
  if (opts.consent !== false) await repo.acceptStaffConsent(leader, PILOT_CONSENT_VERSION);
  const issued = await issueWhatsAppLinkCode(leader, groupId, repo, { now: t0 }).catch((err) => err);
  return { repo, leader, groupId, phone, issued };
}

async function bindLeader(opts: Parameters<typeof seedLeader>[0] = {}) {
  const { repo, leader, groupId, phone, issued } = await seedLeader(opts);
  if (!issued || typeof issued.code !== "string") throw new Error("expected link code issue");
  const linked = await ingestWhatsAppLeaderMessage(
    { messageId: opts.messageId ?? `wamid.link.${phone}`, fromPhoneE164: phone, text: `LINK ${issued.code}` },
    repo,
    { now: t0 },
  );
  if (!linked.accepted) throw new Error(`expected link success, got ${JSON.stringify(linked)}`);
  return { repo, leader, groupId, phone, linkCode: issued.code };
}

async function churchEvidenceCount(repo: DemoRepo, groupId = leaderGroupId) {
  return (await repo.care.listGroupEvidence(groupId)).length;
}

beforeEach(() => {
  for (const k of Object.keys(process.env)) {
    if (k.startsWith("WHATSAPP_")) delete process.env[k];
  }
  process.env.WHATSAPP_GROUP_CODE_SALT = "test-group-salt";
  resetDemoDb();
});

describe("WhatsApp link code issuing and binding lifecycle", () => {
  it("enforces leader role, ownedGroup and staff consent on issueWhatsAppLinkCode", async () => {
    const repo = new DemoRepo();
    const pastor = (await repo.getUserById("user-pastor"))!;
    const leader = (await repo.getUserById("user-leader"))!;
    const otherLeader = (await repo.getUserById("user-leader-2"))!;

    await expect(issueWhatsAppLinkCode(pastor, leaderGroupId, repo, { now: t0 })).rejects.toBeInstanceOf(AccessError);
    await expect(issueWhatsAppLinkCode(leader, otherGroupId, repo, { now: t0 })).rejects.toBeInstanceOf(AccessError);
    await expect(issueWhatsAppLinkCode(otherLeader, otherGroupId, repo, { now: t0 })).rejects.toBeInstanceOf(AccessError);
  });

  it("expires link codes after 10 minutes and consumes them exactly once", async () => {
    const { repo, groupId, issued } = await seedLeader();
    expect(issued.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(Date.parse(issued.expiresAt) - Date.parse(t0)).toBe(10 * 60 * 1000);

    const later = new Date(Date.parse(t0) + 11 * 60 * 1000).toISOString();
    const expired = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.exp", fromPhoneE164: phone1, text: `LINK ${issued.code}` },
      repo,
      { now: later },
    );
    expect(expired).toMatchObject({ accepted: false, outcome: "refused", reply: tFor("linkInvalid") });
    expect(await repo.care.getActiveWhatsAppBindingByPhone(phone1)).toBeNull();

    const fresh = await issueWhatsAppLinkCode((await repo.getUserById("user-leader"))!, groupId, repo, { now: t0 });
    const ok1 = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.l1", fromPhoneE164: phone1, text: `LINK ${fresh.code}` },
      repo,
      { now: t0 },
    );
    expect(ok1).toEqual({ accepted: true, outcome: "linked", reply: tFor("linkSuccess") });
    const replay = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.l2", fromPhoneE164: phone2, text: `LINK ${fresh.code}` },
      repo,
      { now: t0 },
    );
    expect(replay).toEqual({ accepted: false, outcome: "refused", reply: tFor("linkInvalid") });
    expect(await repo.care.getActiveWhatsAppBindingByPhone(phone2)).toBeNull();
    expect((await repo.care.getActiveWhatsAppBindingByPhone(phone1))?.userId).toBe("user-leader");
  });
});

describe("ingestWhatsAppLeaderMessage authorization and zero-write refusals", () => {
  it("refuses unbound senders with 0 evidence writes, even for crisis text, and never echoes input", async () => {
    const repo = new DemoRepo();
    const code = groupCodeForId(leaderGroupId);
    const before = await churchEvidenceCount(repo);
    for (const [i, text] of [
      `NOTE ${code} Brother Chan called 9123 4567 about rent`,
      `NOTE ${code} I don't want to live`,
      `FLAG ${code} 自殺風險很高`,
      "hello freeform message with phone 9123 4567",
    ].entries()) {
      const res = await ingestWhatsAppLeaderMessage(
        { messageId: `wamid.unbound.${i}`, fromPhoneE164: phone1, text },
        repo,
        { now: t0 },
      );
      expect(res.accepted).toBe(false);
      expect(res.outcome).toBe("refused");
      expect(res.reply).toBe(tFor("unbound"));
      expect(res.reply).not.toContain("9123 4567");
      expect(res.reply).not.toContain("Brother Chan");
      expect(res.reply).not.toContain("自殺");
    }
    expect(await churchEvidenceCount(repo)).toBe(before);
  });

  it("refuses cross-owner group codes, non-consented bound users, freeform and oversized bodies with 0 writes", async () => {
    const { repo: repo2, phone: boundPhone2 } = await bindLeader({
      userId: "user-leader-2",
      groupId: otherGroupId,
      phone: phone2,
      messageId: "wamid.link2",
    });
    const leaderBefore = await churchEvidenceCount(repo2, leaderGroupId);

    const foreignCode = groupCodeForId(leaderGroupId);
    const ownCode = groupCodeForId(otherGroupId);
    const crossOwner = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.cross1", fromPhoneE164: boundPhone2, text: `NOTE ${foreignCode} cross owner secret 9123 4567` },
      repo2,
      { now: t0 },
    );
    expect(crossOwner).toEqual({ accepted: false, outcome: "refused", reply: tFor("groupRefused") });
    expect(crossOwner.reply).not.toContain("cross owner");

    const foreignFlag = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.cross2", fromPhoneE164: boundPhone2, text: `FLAG ${foreignCode} cross flag crisis 自殺` },
      repo2,
      { now: t0 },
    );
    expect(foreignFlag.outcome).toBe("refused");
    expect(await churchEvidenceCount(repo2, leaderGroupId)).toBe(leaderBefore);

    const ownCountBefore = await churchEvidenceCount(repo2, otherGroupId);
    for (const [i, text] of [
      "just a freeform note without a command",
      `NOTE ${ownCode} ${"y".repeat(1001)}`,
      `FLAG ${ownCode}`,
      "NOTE BAD99! body",
    ].entries()) {
      const res = await ingestWhatsAppLeaderMessage(
        { messageId: `wamid.invalid.${i}`, fromPhoneE164: boundPhone2, text },
        repo2,
        { now: t0 },
      );
      expect(res.accepted).toBe(false);
      expect(res.outcome).toBe("refused");
      expect(res.reply).not.toContain("just a freeform");
      expect(res.reply).not.toContain("yyyy");
    }
    expect(await churchEvidenceCount(repo2, otherGroupId)).toBe(ownCountBefore);

    const badPhone = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.badphone", fromPhoneE164: "not-a-phone", text: `NOTE ${ownCode} hi` },
      repo2,
      { now: t0 },
    );
    expect(badPhone).toEqual({ accepted: false, outcome: "refused", reply: tFor("formatHint") });

    resetDemoDb();
    const repo3 = new DemoRepo();
    await repo3.care.savePendingWhatsAppCode({ userId: "user-leader", churchId: "church-demo", code: "DIRECT99", expiresAt: "2026-12-31T05:00:00.000Z", now: t0 });
    await ingestWhatsAppLeaderMessage({ messageId: "wamid.dl", fromPhoneE164: phone1, text: "LINK DIRECT99" }, repo3, { now: t0 });
    const beforeNoConsent = await churchEvidenceCount(repo3);
    const noConsent = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.noconsent", fromPhoneE164: phone1, text: `NOTE ${groupCodeForId(leaderGroupId)} should not save` },
      repo3,
      { now: t0 },
    );
    expect(noConsent.outcome).toBe("refused");
    expect(await churchEvidenceCount(repo3)).toBe(beforeNoConsent);
  });
});

describe("ingestWhatsAppLeaderMessage evidence mapping, PII scrub and dedupe", () => {
  it("NOTE stores scrubbed care_note with shareWithPastor=false and default localized title", async () => {
    const { repo, groupId } = await bindLeader();
    const text = "Call 9123 4567 or whatsapp +852 9876 5432 or https://wa.me/85291234567 or mail sam.chan@example.org";
    const res = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.note.pii", fromPhoneE164: phone1, text: `NOTE ${groupCodeForId(groupId)} ${text}` },
      repo,
      { now: t0 },
    );
    expect(res.outcome).toBe("note");
    expect(res.accepted).toBe(true);

    const items = (await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey === "whatsapp:wamid.note.pii");
    expect(items).toHaveLength(1);
    const note = items[0] as CareNoteEvidence;
    expect(note.kind).toBe("care_note");
    expect(note.shareWithPastor).toBe(false);
    expect(note.title).toBe(defaultCareRecordTitle("care_note", "en", t0));
    expect(note.authorId).toBe("user-leader");
    expect(note.body).toContain("[phone]");
    expect(note.body).toContain("[contact]");
    expect(note.body).toContain("[email]");
    for (const leak of ["9123 4567", "9876 5432", "wa.me/852", "sam.chan@example.org"]) {
      expect(note.body).not.toContain(leak);
    }
    expect(res.reply).not.toContain("9123");

    const outcomes: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await ingestWhatsAppLeaderMessage(
        { messageId: "wamid.note.pii", fromPhoneE164: phone1, text: `NOTE ${groupCodeForId(groupId)} ${text}` },
        repo,
        { now: t0 },
      );
      outcomes.push(r.outcome);
    }
    expect(outcomes).toEqual(["duplicate", "duplicate", "duplicate", "duplicate", "duplicate"]);
    expect((await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey === "whatsapp:wamid.note.pii")).toHaveLength(1);
  });

  it("FLAG stores an open support_request scrubbed of PII that is visible to leader and pastor", async () => {
    const { repo, groupId } = await bindLeader();
    const res = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.flag.1", fromPhoneE164: phone1, text: `FLAG ${groupCodeForId(groupId)} Family in crisis, contact 9123 4567` },
      repo,
      { now: t0 },
    );
    expect(res).toMatchObject({ accepted: true, outcome: "flag" });
    const items = (await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey === "whatsapp:wamid.flag.1");
    expect(items).toHaveLength(1);
    const sr = items[0] as SupportRequestEvidence;
    expect(sr.kind).toBe("support_request");
    expect(sr.status).toBe("open");
    expect(sr.resolvedAt).toBeNull();
    expect(sr.leaderId).toBe("user-leader");
    expect(sr.message).toContain("[phone]");
    expect(sr.message).not.toContain("9123 4567");

    const pastorView = projectForViewer({ role: "pastor", userId: "user-pastor", groupId }, sr);
    expect(pastorView).not.toBeNull();
    expect(pastorView!.body).toBe(sr.message);
    expect(projectForViewer({ role: "leader", userId: "user-leader", groupId }, sr)).not.toBeNull();
    expect(projectForViewer({ role: "member", groupId }, sr)).toBeNull();
  });

  it("crisis inside NOTE overrides to open support_request and puts HK helplines first on saved AND already-recorded replies", async () => {
    const { repo, groupId } = await bindLeader();
    const code = groupCodeForId(groupId);
    const crisisText = "NOTE " + code + " She said 'I don't want to live' and he beats me, callback 9123 4567";
    const first = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.crisis.1", fromPhoneE164: phone1, text: crisisText },
      repo,
      { now: t0 },
    );
    expect(first.outcome).toBe("crisis");
    expect(first.accepted).toBe(true);

    const rows = (await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey === "whatsapp:wamid.crisis.1");
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("support_request");
    const sr = rows[0] as SupportRequestEvidence;
    expect(sr.status).toBe("open");
    expect(sr.message).not.toContain("9123 4567");
    expect(projectForViewer({ role: "pastor", userId: "user-pastor", groupId }, sr)).not.toBeNull();
    expect(projectForViewer({ role: "member", groupId }, sr)).toBeNull();

    const replies: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await ingestWhatsAppLeaderMessage(
        { messageId: "wamid.crisis.1", fromPhoneE164: phone1, text: crisisText },
        repo,
        { now: t0 },
      );
      expect(r.outcome).toBe("duplicate");
      expect(r.accepted).toBe(false);
      replies.push(r.reply);
    }
    expect((await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey === "whatsapp:wamid.crisis.1")).toHaveLength(1);

    const assertHelplinesFirst = (reply: string, confirmation: string) => {
      const headerIdx = reply.indexOf(tFor("crisisHeader"));
      expect(headerIdx).toBe(0);
      let lastHelplineIdx = -1;
      for (const h of HELPLINES) {
        const idx = reply.indexOf(h.phone);
        expect(idx).toBeGreaterThan(headerIdx);
        lastHelplineIdx = Math.max(lastHelplineIdx, idx);
      }
      const confirmIdx = reply.indexOf(confirmation);
      expect(confirmIdx).toBeGreaterThan(lastHelplineIdx);
    };
    assertHelplinesFirst(first.reply, tFor("crisisSaved"));
    for (const reply of replies) assertHelplinesFirst(reply, tFor("crisisAlreadyRecorded"));

    const zhCrisis = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.crisis.zh", fromPhoneE164: phone1, text: `記錄 ${code} 同工說想自殺` },
      repo,
      { now: t0 },
    );
    expect(zhCrisis.outcome).toBe("crisis");
    assertHelplinesFirst(zhCrisis.reply, tFor("crisisSaved"));
  });

  it("supports Chinese NOTE/FLAG aliases, panel data and UNLINK revocation", async () => {
    const { repo, leader, groupId } = await bindLeader();
    const code = groupCodeForId(groupId);
    const note = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.zh.note", fromPhoneE164: phone1, text: `記錄 ${code} 姊妹這週失眠，需要關心` },
      repo,
      { now: t0 },
    );
    expect(note.outcome).toBe("note");
    const flag = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.zh.flag", fromPhoneE164: phone1, text: `關注 ${code} 家庭出現家暴情況` },
      repo,
      { now: t0 },
    );
    expect(flag.outcome).toBe("crisis"); // 家暴 is a crisis keyword

    const panel = await getWhatsAppLinkPanelData(leader, groupId, repo, { now: t0 });
    expect(panel).toMatchObject({ groupCode: code, configured: false, activePhone: phone1 });

    const unlinked = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.unlink.1", fromPhoneE164: phone1, text: "UNLINK" },
      repo,
      { now: t0 },
    );
    expect(unlinked).toEqual({ accepted: true, outcome: "unlinked", reply: tFor("unlinkSuccess") });
    expect(await repo.care.getActiveWhatsAppBindingByPhone(phone1)).toBeNull();

    const before = await churchEvidenceCount(repo, groupId);
    const afterUnlink = await ingestWhatsAppLeaderMessage(
      { messageId: "wamid.after.unlink", fromPhoneE164: phone1, text: `NOTE ${code} after unlink` },
      repo,
      { now: t0 },
    );
    expect(afterUnlink.outcome).toBe("refused");
    expect(await churchEvidenceCount(repo, groupId)).toBe(before);

    await bindLeader({ messageId: "wamid.relink" });
    await revokeWhatsAppLink(leader, groupId, repo);
    expect(await repo.care.getActiveWhatsAppBindingByPhone(phone1)).toBeNull();
  });
});

describe("WhatsApp i18n strings compile without ICU tag/placeholder fallbacks", () => {
  it("every whatsapp, whatsappLink and hub.whatsappTemplate string renders in en and zh-Hant", () => {
    for (const messages of [enMessages, zhMessages]) {
      const values = { url: "/leader/care/group-demo", code: "ABCDEFGH", phone: "+85291234567", time: "12:00" };
      const tWhatsApp = createTranslator({ locale: "en", messages, namespace: "whatsapp" });
      for (const key of Object.keys(messages.whatsapp)) {
        const out = tWhatsApp(key as never, values as never);
        expect(out).not.toBe(`whatsapp.${key}`);
        expect(out.startsWith("whatsapp.")).toBe(false);
      }
      expect(tWhatsApp("unbound")).toContain("not linked");
      expect(tWhatsApp("linkSuccess")).toContain("now linked");
      const tLink = createTranslator({ locale: "en", messages, namespace: "whatsappLink" });
      for (const key of Object.keys(messages.whatsappLink)) {
        const out = tLink(key as never, values as never);
        expect(out.startsWith("whatsappLink.")).toBe(false);
      }
      const tHub = createTranslator({ locale: "en", messages, namespace: "hub" });
      expect(tHub("whatsappTemplate")).toContain("NOTE");
    }
  });
});

describe("Privacy projection for WhatsApp evidence and redacted crisis flags", () => {
  it("keeps private care_notes from pastor/member and never exposes redacted crisis checkin/prayer fields", async () => {
    const { repo, groupId } = await bindLeader();
    const code = groupCodeForId(groupId);
    await ingestWhatsAppLeaderMessage({ messageId: "wamid.pn", fromPhoneE164: phone1, text: `NOTE ${code} Private pastoral note 9123 4567` }, repo, { now: t0 });
    await ingestWhatsAppLeaderMessage({ messageId: "wamid.ps", fromPhoneE164: phone1, text: `FLAG ${code} Open support concern` }, repo, { now: t0 });
    const mine = (await repo.care.listGroupEvidence(groupId)).filter((e) => e.dedupeKey?.startsWith("whatsapp:wamid.p"));
    const note = mine.find((e) => e.kind === "care_note")!;
    const sr = mine.find((e) => e.kind === "support_request")!;
    expect(projectForViewer({ role: "leader", userId: "user-leader", groupId }, note)).not.toBeNull();
    expect(projectForViewer({ role: "pastor", userId: "user-pastor", groupId }, note)).toBeNull();
    expect(projectForViewer({ role: "member", groupId }, note)).toBeNull();
    expect(projectForViewer({ role: "member", groupId }, sr)).toBeNull();

    const rawCheckin: CheckinEvidence = {
      id: "c-red-1",
      createdAt: t0,
      occurredAt: t0,
      churchId: "church-demo",
      groupId,
      dedupeKey: "test:redacted-checkin",
      source: { kind: "native", channel: "checkin" },
      kind: "checkin",
      author: { role: "member", displayName: "Real Member Name", shareWithLeader: false, shareWithPastor: false },
      answers: { walk: 1, prayer: 2, fellowship: 3, peace: 1 },
      note: "Raw crisis note mentioning 9123 4567",
      themes: { hopelessness: 3 },
      wantsContact: true,
      crisis: true,
    };
    const rawPrayer: PrayerEvidence = {
      id: "p-red-1",
      createdAt: t0,
      occurredAt: t0,
      churchId: "church-demo",
      groupId,
      dedupeKey: "test:redacted-prayer",
      source: { kind: "native", channel: "prayer" },
      kind: "prayer",
      author: { role: "member", displayName: "Praying Member Name" },
      body: "Crisis prayer with phone 9123 4567",
      themes: { crisis: 2 },
      shareWithPastor: false,
      visibility: "group",
      status: "open",
      answeredAt: null,
      prayedCount: 0,
      crisis: true,
      severity: "crisis",
    };

    const viewers: CareViewer[] = [
      { role: "pastor", userId: "user-pastor", groupId },
      { role: "leader", userId: "user-leader", groupId },
    ];
    let redactedChecked = 0;
    for (const v of viewers) {
      for (const raw of [rawCheckin, rawPrayer]) {
        const p = projectForViewer(v, raw);
        if (!p || !p.redacted) continue;
        redactedChecked++;
        const serialized = JSON.stringify(p);
        expect(p.displayName).toBeNull();
        expect(p.body).toBeNull();
        expect(serialized).not.toContain("9123 4567");
        expect(serialized).not.toContain("Real Member Name");
        expect(serialized).not.toContain("Praying Member Name");
        expect(serialized).not.toContain("Raw crisis note");
        expect(serialized).not.toContain("Crisis prayer with phone");
        if (p.evidence.kind === "checkin") {
          expect(p.evidence.themes).toEqual({});
          expect(p.evidence.wantsContact).toBe(false);
          expect(p.evidence.note).toBeNull();
        } else if (p.evidence.kind === "prayer") {
          expect(p.evidence.themes).toEqual({});
          expect(p.evidence.body).toBe("");
        }
      }
    }
    expect(redactedChecked).toBe(3);
  });
});
