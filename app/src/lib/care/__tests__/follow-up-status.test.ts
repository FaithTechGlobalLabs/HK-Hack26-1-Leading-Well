import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import { AccessError } from "../../services";
import type { FollowUpStatusUpdate } from "../repo";
import { createFollowUp, getLeaderGroupCare, setFollowUpStatus } from "../service";
import type { Evidence, FollowUpEvidence, FollowUpStatus, NewEvidence } from "../types";
import { followUp } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-lifecycle-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

const pastor: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

async function followUpById(demo: DemoRepo, id: string): Promise<FollowUpEvidence> {
  const evidence = await demo.listChurchEvidence("church-demo");
  const item = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === id);
  if (!item) throw new Error(`follow-up ${id} not found`);
  return { ...item, statusHistory: (item.statusHistory ?? []).map((entry) => ({ ...entry })) };
}

async function evidenceSnapshot(demo: DemoRepo, id: string): Promise<Evidence> {
  const evidence = await demo.listChurchEvidence("church-demo");
  const item = evidence.find((e) => e.id === id);
  if (!item) throw new Error(`evidence ${id} not found`);
  return JSON.parse(JSON.stringify(item)) as Evidence;
}

describe("setFollowUpStatus", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  it("moves a seeded follow-up open -> contacted -> done -> open with a persisted trail", async () => {
    expect(await setFollowUpStatus("ev-followup-1", "contacted", leader, demo)).toEqual({ groupId: "group-demo" });
    const contacted = await followUpById(demo, "ev-followup-1");
    expect(contacted.status).toBe("contacted");
    expect(contacted.completedAt).toBeNull();
    expect(Number.isNaN(Date.parse(contacted.contactedAt ?? ""))).toBe(false);
    expect(contacted.statusHistory).toHaveLength(1);
    expect(contacted.statusHistory[0]).toMatchObject({
      status: "contacted",
      byId: "user-leader",
      byName: "Leader Demo",
      byRole: "leader",
    });
    expect(Number.isNaN(Date.parse(contacted.statusHistory[0].at))).toBe(false);

    expect(await setFollowUpStatus("ev-followup-1", "done", leader, demo)).toEqual({ groupId: "group-demo" });
    const done = await followUpById(demo, "ev-followup-1");
    expect(done.status).toBe("done");
    expect(done.contactedAt).toBe(contacted.contactedAt);
    expect(done.completedAt).not.toBeNull();
    expect(Number.isNaN(Date.parse(done.completedAt ?? ""))).toBe(false);
    expect(done.statusHistory.map((entry) => entry.status)).toEqual(["contacted", "done"]);

    expect(await setFollowUpStatus("ev-followup-1", "open", leader, demo)).toEqual({ groupId: "group-demo" });
    const reopened = await followUpById(demo, "ev-followup-1");
    expect(reopened.status).toBe("open");
    expect(reopened.contactedAt).toBeNull();
    expect(reopened.completedAt).toBeNull();
    expect(reopened.statusHistory.map((entry) => entry.status)).toEqual(["contacted", "done", "open"]);
    expect(reopened.statusHistory.slice(0, 2)).toEqual(done.statusHistory);
  });

  it("allows a direct open -> done without fabricating contactedAt", async () => {
    await setFollowUpStatus("ev-followup-1", "done", leader, demo);
    const item = await followUpById(demo, "ev-followup-1");
    expect(item.status).toBe("done");
    expect(item.contactedAt).toBeNull();
    expect(item.completedAt).not.toBeNull();
    expect(Number.isNaN(Date.parse(item.completedAt ?? ""))).toBe(false);
    expect(item.statusHistory).toHaveLength(1);
    expect(item.statusHistory[0]).toMatchObject({
      status: "done",
      byId: "user-leader",
      byName: "Leader Demo",
      byRole: "leader",
    });
  });

  it("rejects invalid transitions and unknown statuses without mutating the stored follow-up", async () => {
    const openState = await followUpById(demo, "ev-followup-1");
    await expect(setFollowUpStatus("ev-followup-1", "open", leader, demo)).rejects.toThrow("Invalid follow-up transition");
    expect(await followUpById(demo, "ev-followup-1")).toEqual(openState);

    const unknownStatus = "bogus" as unknown as FollowUpStatus;
    await expect(setFollowUpStatus("ev-followup-1", unknownStatus, leader, demo)).rejects.toThrow(AccessError);
    expect(await followUpById(demo, "ev-followup-1")).toEqual(openState);

    await setFollowUpStatus("ev-followup-1", "contacted", leader, demo);
    const contactedState = await followUpById(demo, "ev-followup-1");
    await expect(setFollowUpStatus("ev-followup-1", "contacted", leader, demo)).rejects.toThrow("Invalid follow-up transition");
    expect(await followUpById(demo, "ev-followup-1")).toEqual(contactedState);

    await setFollowUpStatus("ev-followup-1", "done", leader, demo);
    const doneState = await followUpById(demo, "ev-followup-1");
    await expect(setFollowUpStatus("ev-followup-1", "contacted", leader, demo)).rejects.toThrow("Invalid follow-up transition");
    expect(await followUpById(demo, "ev-followup-1")).toEqual(doneState);
  });

  it("enforces role, ownership and sharing access before any mutation", async () => {
    const privateBefore = await followUpById(demo, "ev-followup-2");
    const otherGroupBefore = await followUpById(demo, "ev-followup-g2-1");

    expect(await setFollowUpStatus("ev-followup-1", "contacted", pastor, demo)).toEqual({ groupId: "group-demo" });
    const afterPastor = await followUpById(demo, "ev-followup-1");
    expect(afterPastor.status).toBe("contacted");
    expect(afterPastor.statusHistory[0]).toMatchObject({
      byId: "user-pastor",
      byName: "Pastor Demo",
      byRole: "pastor",
    });

    await expect(setFollowUpStatus("ev-followup-2", "open", pastor, demo)).rejects.toThrow(AccessError);
    expect(await followUpById(demo, "ev-followup-2")).toEqual(privateBefore);

    await expect(setFollowUpStatus("ev-followup-g2-1", "open", leader, demo)).rejects.toThrow(AccessError);
    expect(await followUpById(demo, "ev-followup-g2-1")).toEqual(otherGroupBefore);

    const member = { ...leader, id: "user-member", role: "member" } as unknown as AppUser;
    await expect(setFollowUpStatus("ev-followup-1", "done", member, demo)).rejects.toThrow(AccessError);
    expect(await followUpById(demo, "ev-followup-1")).toEqual(afterPastor);

    const otherChurchLeader: AppUser = { ...leader, church_id: "church-other" };
    await expect(setFollowUpStatus("ev-followup-1", "done", otherChurchLeader, demo)).rejects.toThrow(AccessError);
    expect(await followUpById(demo, "ev-followup-1")).toEqual(afterPastor);
  });

  it("captures trimmed actor names and never falls back to email", async () => {
    const namelessLeader: AppUser = { ...leader, display_name: null, email: "leader@example.org" };
    await setFollowUpStatus("ev-followup-1", "contacted", namelessLeader, demo);
    const contacted = await followUpById(demo, "ev-followup-1");
    expect(contacted.statusHistory).toHaveLength(1);
    expect(contacted.statusHistory[0]).toMatchObject({
      byId: "user-leader",
      byName: null,
      byRole: "leader",
    });
    expect(JSON.stringify(contacted)).not.toContain("@");

    const spacedLeader: AppUser = { ...leader, display_name: "  Leader Demo  " };
    await setFollowUpStatus("ev-followup-1", "done", spacedLeader, demo);
    const done = await followUpById(demo, "ev-followup-1");
    expect(done.statusHistory[1]).toMatchObject({
      byId: "user-leader",
      byName: "Leader Demo",
      byRole: "leader",
    });
    expect(JSON.stringify(done)).not.toContain("@");
  });

  it("creates follow-ups with contactedAt null and an empty statusHistory", async () => {
    const result = await createFollowUp(
      "group-demo",
      leader,
      { title: "Fresh follow-up", subject: "Ben", dueAt: "2026-12-31", shareWithPastor: true },
      "leader",
      demo,
    );
    expect(result).toEqual({ ok: true });
    const created = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is FollowUpEvidence => e.kind === "follow_up" && e.title === "Fresh follow-up",
    );
    expect(created).toBeDefined();
    expect(created?.status).toBe("open");
    expect(created?.contactedAt).toBeNull();
    expect(created?.completedAt).toBeNull();
    expect(created?.statusHistory).toEqual([]);
  });

  it("transitions a legacy follow-up row without contactedAt or statusHistory", async () => {
    const legacyFixture: Partial<FollowUpEvidence> = followUp("legacy-followup", 3, { shareWithPastor: true });
    delete legacyFixture.id;
    delete legacyFixture.createdAt;
    delete legacyFixture.contactedAt;
    delete legacyFixture.statusHistory;
    await demo.appendEvidence([legacyFixture as unknown as NewEvidence]);

    const legacy = (await demo.listChurchEvidence("church-demo")).find(
      (e): e is FollowUpEvidence => e.kind === "follow_up" && e.dedupeKey === "test:legacy-followup",
    );
    expect(legacy).toBeDefined();
    if (!legacy) return;
    expect((legacy as Partial<FollowUpEvidence>).statusHistory).toBeUndefined();

    await setFollowUpStatus(legacy.id, "contacted", leader, demo);
    const updated = await followUpById(demo, legacy.id);
    expect(updated.status).toBe("contacted");
    expect(updated.statusHistory).toHaveLength(1);
    expect(updated.statusHistory[0]).toMatchObject({
      status: "contacted",
      byId: "user-leader",
      byName: "Leader Demo",
      byRole: "leader",
    });
    expect(Number.isNaN(Date.parse(updated.contactedAt ?? ""))).toBe(false);
  });

  it("exposes the contacted status and trail through getLeaderGroupCare", async () => {
    await setFollowUpStatus("ev-followup-1", "contacted", leader, demo);
    const stored = await followUpById(demo, "ev-followup-1");
    const data = await getLeaderGroupCare(leader, "group-demo", demo);
    const entry = data.timeline.find((p) => p.evidence.kind === "follow_up" && p.evidence.id === "ev-followup-1");
    expect(entry).toBeDefined();
    if (!entry || entry.evidence.kind !== "follow_up") return;
    expect(entry.evidence.status).toBe("contacted");
    expect(entry.evidence.contactedAt).toBe(stored.contactedAt);
    expect(entry.evidence.statusHistory).toEqual(stored.statusHistory);
  });

  it("rejects a missing follow-up id and a non-follow-up evidence id before any write", async () => {
    await expect(setFollowUpStatus("missing-id", "contacted", leader, demo)).rejects.toThrow(AccessError);

    const noteBefore = await evidenceSnapshot(demo, "ev-note-1");
    expect(noteBefore.kind).toBe("care_note");
    await expect(setFollowUpStatus("ev-note-1", "contacted", leader, demo)).rejects.toThrow(AccessError);
    expect(await evidenceSnapshot(demo, "ev-note-1")).toEqual(noteBefore);

    const seeded = await followUpById(demo, "ev-followup-1");
    expect(seeded.status).toBe("open");
    expect(seeded.contactedAt).toBeNull();
    expect(seeded.completedAt).toBeNull();
    expect(seeded.statusHistory).toEqual([]);
  });

  it("rejects empty and unknown status strings without mutating the stored follow-up", async () => {
    const before = await followUpById(demo, "ev-followup-1");
    await expect(setFollowUpStatus("ev-followup-1", "" as FollowUpStatus, leader, demo)).rejects.toThrow(AccessError);
    const afterEmpty = await followUpById(demo, "ev-followup-1");
    expect(afterEmpty.status).toBe(before.status);
    expect(afterEmpty.contactedAt).toBeNull();
    expect(afterEmpty.completedAt).toBeNull();
    expect(afterEmpty.statusHistory).toHaveLength(0);

    const unknownStatus = "waiting" as unknown as FollowUpStatus;
    await expect(setFollowUpStatus("ev-followup-1", unknownStatus, leader, demo)).rejects.toThrow(AccessError);
    const afterUnknown = await followUpById(demo, "ev-followup-1");
    expect(afterUnknown.status).toBe(before.status);
    expect(afterUnknown.contactedAt).toBeNull();
    expect(afterUnknown.completedAt).toBeNull();
    expect(afterUnknown.statusHistory).toHaveLength(0);
    expect(afterUnknown).toEqual(before);
  });

  it("rejects a same-status target after a transition without appending history", async () => {
    await setFollowUpStatus("ev-followup-1", "contacted", leader, demo);
    const contacted = await followUpById(demo, "ev-followup-1");
    expect(contacted.statusHistory).toHaveLength(1);

    await expect(setFollowUpStatus("ev-followup-1", "contacted", leader, demo)).rejects.toThrow(
      "Invalid follow-up transition",
    );

    const after = await followUpById(demo, "ev-followup-1");
    expect(after).toEqual(contacted);
    expect(after.statusHistory).toHaveLength(1);
  });

  it("treats repeated updateFollowUp calls with the same FollowUpStatusUpdate idempotently", async () => {
    await setFollowUpStatus("ev-followup-1", "contacted", leader, demo);
    const contacted = await followUpById(demo, "ev-followup-1");
    expect(contacted.status).toBe("contacted");
    expect(contacted.statusHistory).toHaveLength(1);

    const update: FollowUpStatusUpdate = {
      status: contacted.status,
      contactedAt: contacted.contactedAt,
      completedAt: contacted.completedAt,
      statusHistory: contacted.statusHistory,
    };

    await demo.updateFollowUp("ev-followup-1", update);
    const afterFirst = await followUpById(demo, "ev-followup-1");
    expect(afterFirst.status).toBe(contacted.status);
    expect(afterFirst.contactedAt).toBe(contacted.contactedAt);
    expect(afterFirst.completedAt).toBe(contacted.completedAt);
    expect(afterFirst.statusHistory).toHaveLength(1);
    expect(afterFirst.statusHistory).toEqual(contacted.statusHistory);
    expect(afterFirst).toEqual(contacted);

    await demo.updateFollowUp("ev-followup-1", update);
    const afterSecond = await followUpById(demo, "ev-followup-1");
    expect(afterSecond.status).toBe(contacted.status);
    expect(afterSecond.contactedAt).toBe(contacted.contactedAt);
    expect(afterSecond.completedAt).toBe(contacted.completedAt);
    expect(afterSecond.statusHistory).toHaveLength(1);
    expect(afterSecond.statusHistory).toEqual(contacted.statusHistory);
    expect(afterSecond).toEqual(contacted);
  });
});
