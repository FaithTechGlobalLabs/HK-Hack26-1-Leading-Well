import os from "node:os";
import path from "node:path";
import { ZodError } from "zod";
import { beforeEach, describe, expect, it } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import { AccessError } from "../../services";
import { projectForViewer, type CareViewer } from "../privacy";
import { confirmOutreachForFlag, OutreachNotConfirmableError } from "../service";
import type { Evidence, NewEvidence } from "../types";
import { checkin, followUp, leaderCheckin } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-outreach-confirm-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};
const otherLeader: AppUser = { ...leader, id: "user-leader-2", email: "leader2@example.org" };
const pastor: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

const leaderViewer = (groupId = "group-demo"): CareViewer => ({ role: "leader", userId: leader.id, groupId });

function stripOutreach(e: Evidence) {
  const { outreachConfirmedAt: _o, ...rest } = e as Evidence & { outreachConfirmedAt?: string | null };
  return rest;
}

function confirmedAt(e: Evidence): string | null {
  return "outreachConfirmedAt" in e ? (e.outreachConfirmedAt ?? null) : null;
}

describe("confirmOutreachForFlag", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  async function appendAndGet(items: NewEvidence[]): Promise<Evidence[]> {
    await demo.appendEvidence(items);
    const all = await demo.listChurchEvidence("church-demo");
    return items.map((item) => {
      const found = all.find((e) => e.dedupeKey === item.dedupeKey);
      if (!found) throw new Error(`missing seeded evidence ${item.dedupeKey}`);
      return JSON.parse(JSON.stringify(found)) as Evidence;
    });
  }

  it("confirms an owned-group shared member wantsContact check-in on only that row and stays idempotent", async () => {
    const [target, sibling] = await appendAndGet([
      checkin("oc-target", 1, {
        wantsContact: true,
        note: "Please call me",
        author: { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: false },
      }) as NewEvidence,
      checkin("oc-sibling", 1, {
        wantsContact: true,
        author: { role: "member", displayName: "Ben", shareWithLeader: true, shareWithPastor: false },
      }) as NewEvidence,
    ]);

    const res1 = await confirmOutreachForFlag(leader, target.id, demo);
    expect(Number.isNaN(Date.parse(res1.outreachConfirmedAt))).toBe(false);

    const afterAll = await demo.listChurchEvidence("church-demo");
    const afterTarget = afterAll.find((e) => e.id === target.id)!;
    const afterSibling = afterAll.find((e) => e.id === sibling.id)!;
    expect(confirmedAt(afterTarget)).toBe(res1.outreachConfirmedAt);
    expect(confirmedAt(afterSibling)).toBeNull();
    expect(stripOutreach(afterTarget)).toEqual(stripOutreach(target));

    const res2 = await confirmOutreachForFlag(leader, target.id, demo);
    expect(res2.outreachConfirmedAt).toBe(res1.outreachConfirmedAt);
  });

  it("confirms a non-redacted follow_up without changing status or statusHistory", async () => {
    const [fu] = await appendAndGet([followUp("oc-fu", 1, { shareWithPastor: false }) as NewEvidence]);
    const res = await confirmOutreachForFlag(leader, fu.id, demo);
    const after = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === fu.id)!;
    expect(confirmedAt(after)).toBe(res.outreachConfirmedAt);
    expect(stripOutreach(after)).toEqual(stripOutreach(fu));
    expect(after.kind === "follow_up" && after.status).toBe("open");
  });

  it("rejects cross-group leaders and pastor role with AccessError and no write", async () => {
    const [target] = await appendAndGet([
      checkin("oc-cross", 1, {
        wantsContact: true,
        author: { role: "member", displayName: "Ben", shareWithLeader: true, shareWithPastor: false },
      }) as NewEvidence,
    ]);

    await expect(confirmOutreachForFlag(otherLeader, target.id, demo)).rejects.toBeInstanceOf(AccessError);
    await expect(confirmOutreachForFlag(pastor, target.id, demo)).rejects.toBeInstanceOf(AccessError);
    const after = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === target.id)!;
    expect(after).toEqual(target);
  });

  it("rejects missing ids and other-church evidence ids with AccessError and no write", async () => {
    const otherChurch = checkin("oc-other-church", 1, {
      wantsContact: true,
      author: { role: "member", displayName: "Ben", shareWithLeader: true, shareWithPastor: false },
    }) as NewEvidence;
    otherChurch.churchId = "church-other";
    otherChurch.groupId = "group-other-church";
    await demo.appendEvidence([otherChurch]);
    const otherStored = (await demo.listChurchEvidence("church-other")).find((e) => e.dedupeKey === otherChurch.dedupeKey)!;

    await expect(confirmOutreachForFlag(leader, "missing-evidence-id", demo)).rejects.toBeInstanceOf(AccessError);
    await expect(confirmOutreachForFlag(leader, otherStored.id, demo)).rejects.toBeInstanceOf(AccessError);
    const otherAfter = (await demo.listChurchEvidence("church-other")).find((e) => e.id === otherStored.id)!;
    expect(otherAfter).toEqual(otherStored);
  });

  it("rejects redacted unshared wantsContact and crisis check-ins without leaking PII in errors", async () => {
    const [unsharedContact, unsharedCrisis, hiddenPlain] = await appendAndGet([
      checkin("oc-unshared-contact", 1, {
        wantsContact: true,
        crisis: false,
        note: "SECRET-CONTACT-NOTE-9911",
        themes: { grief: 3 },
        author: { role: "member", displayName: "Secret Person Alpha", shareWithLeader: false, shareWithPastor: false },
      }) as NewEvidence,
      checkin("oc-unshared-crisis", 1, {
        crisis: true,
        wantsContact: true,
        note: "SECRET-CRISIS-NOTE-8822",
        themes: { lament: 2 },
        author: { role: "member", displayName: "Secret Person Beta", shareWithLeader: false, shareWithPastor: false },
      }) as NewEvidence,
      checkin("oc-hidden-plain", 1, {
        crisis: false,
        wantsContact: false,
        author: { role: "member", displayName: "Hidden Gamma", shareWithLeader: false, shareWithPastor: false },
      }) as NewEvidence,
    ]);

    for (const row of [unsharedContact, unsharedCrisis]) {
      expect(projectForViewer(leaderViewer(), row)?.redacted).toBe(true);
    }
    expect(projectForViewer(leaderViewer(), hiddenPlain)).toBeNull();

    const secrets = [
      "SECRET-CONTACT-NOTE-9911",
      "SECRET-CRISIS-NOTE-8822",
      "Secret Person Alpha",
      "Secret Person Beta",
      "grief",
      "lament",
    ];
    for (const row of [unsharedContact, unsharedCrisis, hiddenPlain]) {
      let caught: unknown;
      await confirmOutreachForFlag(leader, row.id, demo).catch((err) => {
        caught = err;
      });
      expect(caught).toBeInstanceOf(OutreachNotConfirmableError);
      const errText = `${(caught as Error).message}\n${(caught as Error).stack}\n${JSON.stringify(caught, Object.getOwnPropertyNames(caught as object))}`;
      for (const secret of secrets) expect(errText).not.toContain(secret);
    }

    const afterAll = await demo.listChurchEvidence("church-demo");
    for (const before of [unsharedContact, unsharedCrisis, hiddenPlain]) {
      expect(afterAll.find((e) => e.id === before.id)).toEqual(before);
    }
  });

  it("confirms non-redacted crisis check-ins while keeping crisis true and pastor projection intact", async () => {
    const [crisisRow] = await appendAndGet([
      checkin("oc-shared-crisis", 1, {
        crisis: true,
        wantsContact: true,
        note: "Shared crisis note stays visible",
        author: { role: "member", displayName: "Shared Person", shareWithLeader: true, shareWithPastor: true },
      }) as NewEvidence,
    ]);

    const res = await confirmOutreachForFlag(leader, crisisRow.id, demo);
    const after = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === crisisRow.id)!;
    expect(confirmedAt(after)).toBe(res.outreachConfirmedAt);
    expect(after.kind === "checkin" && after.crisis).toBe(true);
    expect(stripOutreach(after)).toEqual(stripOutreach(crisisRow));

    const pastorView = projectForViewer({ role: "pastor", userId: pastor.id, groupId: "group-demo" }, after);
    expect(pastorView).not.toBeNull();
    expect(pastorView!.redacted).toBe(false);
    expect(pastorView!.evidence.kind === "checkin" && pastorView!.evidence.crisis).toBe(true);
  });

  it("rejects leader-authored check-ins and invalid evidence ids without writing", async () => {
    const [ownCheckin] = await appendAndGet([leaderCheckin("oc-leader-ci", 1, leader.id) as NewEvidence]);
    expect(projectForViewer(leaderViewer(), ownCheckin)?.redacted).toBe(false);

    await expect(confirmOutreachForFlag(leader, ownCheckin.id, demo)).rejects.toBeInstanceOf(OutreachNotConfirmableError);
    await expect(confirmOutreachForFlag(leader, "", demo)).rejects.toBeInstanceOf(ZodError);
    await expect(confirmOutreachForFlag(leader, "x".repeat(129), demo)).rejects.toBeInstanceOf(ZodError);

    const after = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === ownCheckin.id)!;
    expect(after).toEqual(ownCheckin);
  });
});
