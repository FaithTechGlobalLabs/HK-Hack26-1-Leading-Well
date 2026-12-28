import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { buildDemoDb, DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import {
  actorRefForLeader,
  actorRefForMember,
  createMemberRefValue,
  MEMBER_REF_COOKIE,
  MEMBER_REF_MAX_AGE,
  memberRefCookieOptions,
  normalizeMemberRef,
} from "../actor-ref";
import {
  getMemberCarePage,
  recordMemberPrayerViews,
  toggleLeaderPrayerReaction,
  toggleMemberPrayerReaction,
} from "../service";
import type { NewEvidence, PrayerEvidence } from "../types";
import { NOW } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-engagement-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const LEADER: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

const MEMBER_A = actorRefForMember("a".repeat(32));
const MEMBER_B = actorRefForMember("b".repeat(32));

function crisisPrayer(groupId = "group-demo"): NewEvidence {
  return {
    dedupeKey: `test:crisis-prayer-${groupId}`,
    churchId: "church-demo",
    groupId,
    occurredAt: NOW,
    source: { kind: "native", channel: "prayer" },
    kind: "prayer",
    body: "Crisis prayer body",
    themes: {},
    author: { role: "member", displayName: null },
    visibility: "group",
    shareWithPastor: false,
    status: "open",
    answeredAt: null,
    prayedCount: 0,
    crisis: true,
    severity: "crisis",
    consentVersion: null,
  };
}

describe("anonymous browser reference", () => {
  it("creates 128-bit opaque hex references and validates them", () => {
    const a = createMemberRefValue();
    const b = createMemberRefValue();
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(b).not.toBe(a);
    expect(normalizeMemberRef(a)).toBe(a);
    expect(normalizeMemberRef("not-valid")).toBeNull();
    expect(normalizeMemberRef(undefined)).toBeNull();
    expect(actorRefForMember(a)).toBe(`m:${a}`);
    expect(actorRefForLeader("user-leader")).toBe("u:user-leader");
  });

  it("sets httpOnly, Lax, /care scoped cookie options with Secure in production", () => {
    const previous = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      const prod = memberRefCookieOptions();
      expect(prod).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/care",
        maxAge: MEMBER_REF_MAX_AGE,
      });
      expect(MEMBER_REF_COOKIE).toBeTruthy();
      expect(prod.maxAge).toBeGreaterThanOrEqual(60 * 60 * 24 * 30);

      (process.env as Record<string, string>).NODE_ENV = "test";
      expect(memberRefCookieOptions().secure).toBe(false);
    } finally {
      (process.env as Record<string, string>).NODE_ENV = previous ?? "test";
    }
  });
});

describe("prayer engagement in DemoRepo and service", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  it("seeds DB version 7 with reaction rows matching seeded counts and reset restores them", async () => {
    const db = buildDemoDb();
    expect(db.version).toBe(7);
    const prayers = db.evidence.filter((e): e is PrayerEvidence => e.kind === "prayer");
    for (const p of prayers) {
      const rows = db.prayerReactions.filter((r) => r.evidenceId === p.id);
      expect(rows).toHaveLength(Math.min(p.prayedCount, 100));
      expect(rows.every((r) => r.createdAt === p.occurredAt)).toBe(true);
    }

    const target = prayers.find((p) => p.id === "ev-prayer-1");
    expect(target).toBeDefined();
    const before = target?.prayedCount ?? 0;
    await demo.togglePrayerReaction("ev-prayer-1", MEMBER_A, { token: "demo-care" });
    expect((await demo.listGroupEvidence("group-demo")).find((e) => e.id === "ev-prayer-1")).toMatchObject({
      prayedCount: before + 1,
    });

    resetDemoDb();
    const reset = new DemoRepo();
    expect((await reset.listGroupEvidence("group-demo")).find((e) => e.id === "ev-prayer-1")).toMatchObject({
      prayedCount: before,
    });
  });

  it("toggles one reaction per actor, floors at zero, and never decrements without a reaction row", async () => {
    const before = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is PrayerEvidence => e.kind === "prayer" && e.id === "ev-prayer-4",
    );
    expect(before).toBeDefined();
    const initial = before?.prayedCount ?? 0;

    const first = await demo.togglePrayerReaction("ev-prayer-4", MEMBER_A, { token: "demo-care" });
    expect(first).toEqual({ ok: true, reacted: true, count: initial + 1 });
    const second = await demo.togglePrayerReaction("ev-prayer-4", MEMBER_A, { token: "demo-care" });
    expect(second).toEqual({ ok: true, reacted: false, count: initial });
    // A second toggle by another actor on the same baseline does not drop below its row count.
    const third = await demo.togglePrayerReaction("ev-prayer-4", MEMBER_B, { token: "demo-care" });
    expect(third).toEqual({ ok: true, reacted: true, count: initial + 1 });

    const zeroProbe: NewEvidence = {
      dedupeKey: "test:zero-floor",
      churchId: "church-demo",
      groupId: "group-demo",
      occurredAt: NOW,
      source: { kind: "native", channel: "prayer" },
      kind: "prayer",
      body: "Zero floor prayer",
      themes: {},
      author: { role: "member", displayName: null },
      visibility: "group",
      shareWithPastor: false,
      status: "open",
      answeredAt: null,
      prayedCount: 0,
      crisis: false,
      consentVersion: null,
    };
    await demo.appendEvidence([zeroProbe]);
    const stored = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is PrayerEvidence => e.kind === "prayer" && e.dedupeKey === "test:zero-floor",
    );
    expect(stored).toBeDefined();
    if (!stored) return;
    expect(await demo.togglePrayerReaction(stored.id, MEMBER_A, { token: "demo-care" })).toEqual({
      ok: true,
      reacted: true,
      count: 1,
    });
    expect(await demo.togglePrayerReaction(stored.id, MEMBER_A, { token: "demo-care" })).toEqual({
      ok: true,
      reacted: false,
      count: 0,
    });
    expect((await demo.listGroupEvidence("group-demo")).find((e) => e.id === stored.id)).toMatchObject({ prayedCount: 0 });
    expect(await demo.togglePrayerReaction(stored.id, "legacy:999", { token: "demo-care" })).toEqual({
      ok: true,
      reacted: true,
      count: 1,
    });
  });

  it("records one unique seen entry per browser reference and skips hidden prayers", async () => {
    const record = () =>
      recordMemberPrayerViews(
        "demo-care",
        ["ev-prayer-1", "ev-prayer-2", "ev-prayer-3", "ev-prayer-g2-1", "missing"],
        MEMBER_A,
        demo,
      );
    const first = await record();
    expect(first.ok).toBe(true);
    expect(first.recorded).toBe(2);
    const second = await record();
    expect(second).toEqual({ ok: true, recorded: 0 });

    const engagement = await demo.getPrayerEngagement(["ev-prayer-1", "ev-prayer-3", "ev-prayer-g2-1"], MEMBER_A, {
      token: "demo-care",
    });
    expect(engagement["ev-prayer-1"]?.reacted).toBe(false);
    expect(engagement["ev-prayer-1"]?.seenCount).toBe(
      (buildDemoDb().prayerViews.filter((v) => v.evidenceId === "ev-prayer-1").length) + 1,
    );
    expect(engagement["ev-prayer-3"]).toBeUndefined();
    expect(engagement["ev-prayer-g2-1"]).toBeUndefined();

    const other = await recordMemberPrayerViews("demo-care", ["ev-prayer-1"], MEMBER_B, demo);
    expect(other).toEqual({ ok: true, recorded: 1 });
  });

  it("validates member reaction eligibility and rejects ineligible targets without changes", async () => {
    await demo.appendEvidence([crisisPrayer()]);
    const evidence = await demo.listGroupEvidence("group-demo");
    const crisis = evidence.find((e): e is PrayerEvidence => e.kind === "prayer" && e.dedupeKey === "test:crisis-prayer-group-demo");
    const before = evidence.map((e) => (e.kind === "prayer" ? e.prayedCount : null));

    expect(await toggleMemberPrayerReaction("demo-care", "ev-prayer-3", MEMBER_A, demo)).toEqual({ ok: false });
    expect(await toggleMemberPrayerReaction("demo-care", "ev-prayer-g2-1", MEMBER_A, demo)).toEqual({ ok: false });
    expect(await toggleMemberPrayerReaction("demo-care", "missing", MEMBER_A, demo)).toEqual({ ok: false });
    expect(await toggleMemberPrayerReaction("inactive-token", "ev-prayer-1", MEMBER_A, demo)).toEqual({ ok: false });
    if (crisis) {
      expect(await toggleMemberPrayerReaction("demo-care", crisis.id, MEMBER_A, demo)).toEqual({ ok: false });
    }
    const after = (await demo.listGroupEvidence("group-demo")).map((e) =>
      e.kind === "prayer" ? e.prayedCount : null,
    );
    expect(after).toEqual(before);

    const ok = await toggleMemberPrayerReaction("demo-care", "ev-prayer-1", MEMBER_A, demo);
    expect(ok).toMatchObject({ ok: true, reacted: true });
    const toggled = await toggleMemberPrayerReaction("demo-care", "ev-prayer-1", MEMBER_A, demo);
    expect(toggled).toMatchObject({ ok: true, reacted: false });

    const page = await getMemberCarePage("demo-care", demo, MEMBER_A);
    expect(page?.engagement["ev-prayer-1"]?.reacted).toBe(false);
    const pageAfterReact = await (async () => {
      await toggleMemberPrayerReaction("demo-care", "ev-prayer-1", MEMBER_A, demo);
      return getMemberCarePage("demo-care", demo, MEMBER_A);
    })();
    expect(pageAfterReact?.engagement["ev-prayer-1"]?.reacted).toBe(true);
  });

  it("validates leader reaction eligibility and cross-group rejection", async () => {
    const ok = await toggleLeaderPrayerReaction("group-demo", "ev-prayer-3", LEADER, demo);
    expect(ok).toMatchObject({ ok: true, reacted: true });
    const back = await toggleLeaderPrayerReaction("group-demo", "ev-prayer-3", LEADER, demo);
    expect(back).toMatchObject({ ok: true, reacted: false });

    await expect(toggleLeaderPrayerReaction("group-demo-2", "ev-prayer-g2-1", LEADER, demo)).rejects.toThrow();

    await demo.appendEvidence([crisisPrayer()]);
    const crisis = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is PrayerEvidence => e.kind === "prayer" && e.dedupeKey === "test:crisis-prayer-group-demo",
    );
    if (crisis) {
      expect(await toggleLeaderPrayerReaction("group-demo", crisis.id, LEADER, demo)).toEqual({ ok: false });
    }
  });

  it("lists reaction events with only group scope and timestamps", async () => {
    const all = await demo.listReactionEvents({ groupId: "group-demo" });
    const g2 = await demo.listReactionEvents({ groupId: "group-demo-2" });
    expect(all.length).toBeGreaterThan(0);
    expect(g2.length).toBeGreaterThan(0);
    expect(all.every((event) => event.groupId === "group-demo")).toBe(true);
    for (const event of all) {
      expect(Object.keys(event).sort()).toEqual(["groupId", "occurredAt"]);
      expect(typeof event.occurredAt).toBe("string");
    }
    const seeded = buildDemoDb();
    expect(all).toHaveLength(
      seeded.prayerReactions.filter((r) => {
        const prayer = seeded.evidence.find((e) => e.id === r.evidenceId);
        return prayer?.kind === "prayer" && prayer.groupId === "group-demo";
      }).length,
    );

    const evidence = await demo.listGroupEvidence("group-demo");
    expect(JSON.stringify(evidence)).not.toContain("legacy:");
  });
});
