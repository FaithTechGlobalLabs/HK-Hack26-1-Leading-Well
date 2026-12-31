import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hookCalls = vi.hoisted(() => ({
  cookieGets: [] as string[],
  cookieSets: [] as unknown[],
  revalidated: [] as string[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      hookCalls.cookieGets.push(name);
      return undefined;
    },
    set: (...args: unknown[]) => {
      hookCalls.cookieSets.push(args);
    },
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (p: string) => {
    hookCalls.revalidated.push(p);
  },
}));

import { buildDemoDb, DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import { AccessError } from "../../services";
import { config, LEGACY_MEMBER_REF_COOKIE, proxy } from "../../../proxy";
import { incrementPrayerSupportAction } from "../../../app/care/[token]/actions";
import {
  getLeaderGroupCare,
  getMemberCarePage,
  incrementLeaderPrayerSupport,
  incrementMemberPrayerSupport,
} from "../service";
import type { NewEvidence, PrayerEvidence } from "../types";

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

const LEADER_TWO: AppUser = {
  id: "user-leader-2",
  email: "leader2@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "May Chan",
  locale: "en",
};

const crisisProbe: NewEvidence = {
  dedupeKey: "test:engagement-crisis-prayer",
  churchId: "church-demo",
  groupId: "group-demo",
  occurredAt: new Date().toISOString(),
  source: { kind: "native", channel: "prayer" },
  kind: "prayer",
  body: "Crisis support probe prayer",
  themes: {},
  author: { role: "member", displayName: null },
  visibility: "group",
  shareWithPastor: true,
  status: "open",
  answeredAt: null,
  prayedCount: 0,
  crisis: true,
  severity: "crisis",
  consentVersion: null,
};

describe("aggregate prayer support and legacy cookie retirement", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
    hookCalls.cookieGets.length = 0;
    hookCalls.cookieSets.length = 0;
    hookCalls.revalidated.length = 0;
  });

  it("increments prayed_count on repeat calls without storing reaction or view records", async () => {
    expect(await demo.incrementPrayerSupport("ev-prayer-1")).toBe(5);
    expect(await demo.incrementPrayerSupport("ev-prayer-1")).toBe(6);
    expect(await demo.incrementPrayerSupport("ev-prayer-1")).toBe(7);

    const raw = fs.readFileSync(tempFile, "utf8");
    const db = JSON.parse(raw);
    expect("prayerReactions" in db).toBe(false);
    expect("prayerViews" in db).toBe(false);
    expect(raw).not.toMatch(/actorRef|lw_care_ref|"legacy:|legacy-view:/);
    expect(db.evidence.find((e: PrayerEvidence) => e.id === "ev-prayer-1").prayedCount).toBe(7);
  });

  it("bumps the demo db version and drops retired reaction and view fields", () => {
    const db = buildDemoDb() as unknown as Record<string, unknown>;
    expect(db.version).toBe(9);
    expect(db.whatsappBindings).toEqual([]);
    expect("prayerReactions" in db).toBe(false);
    expect("prayerViews" in db).toBe(false);
    expect(JSON.stringify(db)).not.toContain("lw_care_ref");
    expect(JSON.stringify(db)).not.toMatch(/legacy-view:|legacy:/);
  });

  it("resetDemoDb restores seeded prayer support counts", async () => {
    await demo.incrementPrayerSupport("ev-prayer-1");
    await demo.incrementPrayerSupport("ev-prayer-1");
    resetDemoDb();
    const fresh = new DemoRepo();
    expect(await fresh.incrementPrayerSupport("ev-prayer-1")).toBe(5);
  });

  it("rejects missing or non-prayer ids in the repository layer", async () => {
    await expect(demo.incrementPrayerSupport("missing-prayer")).rejects.toThrow("Prayer not found");
    const nonPrayer = (await demo.listGroupEvidence("group-demo")).find((e) => e.kind !== "prayer");
    expect(nonPrayer).toBeDefined();
    if (nonPrayer) await expect(demo.incrementPrayerSupport(nonPrayer.id)).rejects.toThrow("Prayer not found");
  });

  it("strips severity and returns only visible prayers with no engagement map on the member page", async () => {
    await demo.appendEvidence([crisisProbe]);
    const page = await getMemberCarePage("demo-care", demo);
    expect(page).not.toBeNull();
    if (!page) return;
    expect("engagement" in page).toBe(false);
    expect(page.prayers.map((p) => p.evidence.id)).toEqual([
      "ev-prayer-1",
      "ev-prayer-4",
      "ev-prayer-5",
      "ev-prayer-2",
    ]);
    for (const p of page.prayers) {
      expect("severity" in p.evidence).toBe(false);
      expect("actorRef" in p.evidence).toBe(false);
    }
    const serialized = JSON.stringify(page);
    expect(serialized).not.toContain('"severity"');
    expect(serialized).not.toContain("wrestling with doubt");
    expect(serialized).not.toContain("Crisis support probe prayer");
    expect(serialized).not.toContain("ev-prayer-3");
    expect(serialized).not.toContain("ev-prayer-g2-1");
  });

  it("increments support for visible non-crisis group prayers through the member service", async () => {
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-1", demo)).toEqual({ ok: true, count: 5 });
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-1", demo)).toEqual({ ok: true, count: 6 });
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-5", demo)).toEqual({ ok: true, count: 3 });
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-2", demo)).toEqual({ ok: true, count: 8 });
    expect(hookCalls.cookieSets).toEqual([]);
  });

  it("rejects leaders-only, cross-group, crisis, missing and inactive-link support increments without changing counts", async () => {
    await demo.appendEvidence([crisisProbe]);
    const crisis = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is PrayerEvidence => e.kind === "prayer" && e.dedupeKey === crisisProbe.dedupeKey,
    );
    expect(crisis).toBeDefined();

    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-3", demo)).toEqual({ ok: false });
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-g2-1", demo)).toEqual({ ok: false });
    expect(await incrementMemberPrayerSupport("demo-care", "ev-prayer-g2-2", demo)).toEqual({ ok: false });
    expect(await incrementMemberPrayerSupport("demo-care", "missing", demo)).toEqual({ ok: false });
    expect(await incrementMemberPrayerSupport("unknown-token", "ev-prayer-1", demo)).toEqual({ ok: false });
    if (crisis) expect(await incrementMemberPrayerSupport("demo-care", crisis.id, demo)).toEqual({ ok: false });

    const after = await demo.listGroupEvidence("group-demo");
    expect(after.find((e) => e.id === "ev-prayer-3")).toMatchObject({ prayedCount: 1 });
    expect((await demo.listGroupEvidence("group-demo-2")).find((e) => e.id === "ev-prayer-g2-1")).toMatchObject({
      prayedCount: 3,
    });
    if (crisis) expect(after.find((e) => e.id === crisis.id)).toMatchObject({ prayedCount: 0 });
  });

  it("increments leader support through owned groups and rejects cross-group, crisis and foreign leaders", async () => {
    await demo.appendEvidence([crisisProbe]);
    const crisis = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is PrayerEvidence => e.kind === "prayer" && e.dedupeKey === crisisProbe.dedupeKey,
    );
    expect(crisis).toBeDefined();

    expect(await incrementLeaderPrayerSupport("group-demo", "ev-prayer-1", LEADER, demo)).toEqual({ ok: true, count: 5 });
    expect(await incrementLeaderPrayerSupport("group-demo", "ev-prayer-3", LEADER, demo)).toEqual({ ok: true, count: 2 });
    expect(await incrementLeaderPrayerSupport("group-demo", "ev-prayer-g2-1", LEADER, demo)).toEqual({ ok: false });
    if (crisis) expect(await incrementLeaderPrayerSupport("group-demo", crisis.id, LEADER, demo)).toEqual({ ok: false });
    await expect(incrementLeaderPrayerSupport("group-demo", "ev-prayer-1", LEADER_TWO, demo)).rejects.toBeInstanceOf(
      AccessError,
    );
    const after = await demo.listGroupEvidence("group-demo");
    if (crisis) expect(after.find((e) => e.id === crisis.id)).toMatchObject({ prayedCount: 0 });
    expect((await demo.listGroupEvidence("group-demo-2")).find((e) => e.id === "ev-prayer-g2-1")).toMatchObject({
      prayedCount: 3,
    });
  });

  it("keeps the leader care read model free of engagement, reaction and seen data", async () => {
    const data = await getLeaderGroupCare(LEADER, "group-demo", demo);
    expect("engagement" in data).toBe(false);
    expect(data.prayerBoard.map((p) => p.evidence.id)).toEqual([
      "ev-prayer-3",
      "ev-prayer-1",
      "ev-prayer-5",
      "ev-prayer-4",
      "ev-prayer-2",
    ]);
    expect(data.prayerAlerts.map((p) => p.evidence.id)).toEqual(["ev-prayer-3", "ev-prayer-1"]);
    const serialized = JSON.stringify(data);
    for (const retired of ["seenCount", "reacted", "prayer-seen-count", "prayerReactions", "watchPrayers", "concernPrayers", "crisisPrayers"]) {
      expect(serialized).not.toContain(retired);
    }
  });

  it("increments support through the member server action and revalidates without touching cookies", async () => {
    expect(await incrementPrayerSupportAction("demo-care", "ev-prayer-1")).toEqual({ ok: true, count: 5 });
    expect(await incrementPrayerSupportAction("demo-care", "ev-prayer-1")).toEqual({ ok: true, count: 6 });
    expect(hookCalls.revalidated).toEqual(["/care/demo-care", "/care/demo-care"]);
    expect(hookCalls.cookieSets).toEqual([]);
    expect(hookCalls.cookieGets).toEqual([]);
  });

  it("returns ok false from the support action for hidden prayers and invalid links", async () => {
    expect(await incrementPrayerSupportAction("demo-care", "ev-prayer-3")).toEqual({ ok: false });
    expect(await incrementPrayerSupportAction("demo-care", "ev-prayer-g2-1")).toEqual({ ok: false });
    expect(await incrementPrayerSupportAction("demo-care", "missing")).toEqual({ ok: false });
    expect(await incrementPrayerSupportAction("bad-token", "ev-prayer-1")).toEqual({ ok: false });
    expect(hookCalls.revalidated).toEqual([]);
    expect(hookCalls.cookieSets).toEqual([]);
  });

  it("proxy expires a legacy lw_care_ref cookie on member page GETs", () => {
    const request = new NextRequest("http://localhost:3000/care/demo-care", {
      headers: { cookie: `${LEGACY_MEMBER_REF_COOKIE}=${"a".repeat(32)}` },
    });
    const response = proxy(request);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${LEGACY_MEMBER_REF_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("max-age=0");
    expect(setCookie).toContain("Path=/care");
  });

  it("proxy leaves cookie-free GETs and support POSTs untouched", () => {
    const cleanGet = proxy(new NextRequest("http://localhost:3000/care/demo-care"));
    expect(cleanGet.headers.get("set-cookie")).toBeNull();

    const supportPost = proxy(
      new NextRequest("http://localhost:3000/care/demo-care", {
        method: "POST",
        headers: { cookie: `${LEGACY_MEMBER_REF_COOKIE}=${"a".repeat(32)}` },
      }),
    );
    expect(supportPost.headers.get("set-cookie")).toBeNull();
    expect(config.matcher).toEqual(["/care/:path*"]);
  });

  it("has no actor-ref module or browser reference reads left in member flows", async () => {
    expect(fs.existsSync(path.join(__dirname, "..", "actor-ref.ts"))).toBe(false);
    expect(
      fs.existsSync(path.join(__dirname, "..", "..", "..", "components", "care", "prayer-view-tracker.tsx")),
    ).toBe(false);
    await getMemberCarePage("demo-care", demo);
    await incrementMemberPrayerSupport("demo-care", "ev-prayer-1", demo);
    await incrementPrayerSupportAction("demo-care", "ev-prayer-1");
    expect(hookCalls.cookieGets).toEqual([]);
    expect(hookCalls.cookieSets).toEqual([]);
  });
});
