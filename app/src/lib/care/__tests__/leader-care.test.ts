import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import { createPrayerReachOut, getLeaderGroupCare, getPastorGroupCare } from "../service";
import type { Evidence, NewEvidence, PrayerEvidence } from "../types";

const tempFile = path.join(os.tmpdir(), `care-leader-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const LEADER: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

const PASTOR: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

const DAY = 86_400_000;

function at(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY).toISOString();
}

function prayerProbe(
  key: string,
  daysAgo: number,
  extra: Partial<Pick<PrayerEvidence, "severity" | "crisis" | "shareWithPastor" | "author" | "status" | "answeredAt" | "body">> = {},
): NewEvidence {
  return {
    dedupeKey: `test:leader-${key}`,
    churchId: "church-demo",
    groupId: "group-demo",
    occurredAt: at(daysAgo),
    source: { kind: "native", channel: "prayer" },
    kind: "prayer",
    body: extra.body ?? `Body for ${key}`,
    themes: {},
    author: extra.author ?? { role: "member", displayName: null },
    visibility: "group",
    shareWithPastor: extra.shareWithPastor ?? false,
    status: extra.status ?? "open",
    answeredAt: extra.answeredAt ?? null,
    prayedCount: 0,
    crisis: extra.crisis ?? false,
    ...(extra.severity ? { severity: extra.severity } : {}),
    consentVersion: null,
  };
}

describe("leader care sorted board, alerts and reach-out", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  it("orders the prayer board by severity band then newest first", async () => {
    await demo.appendEvidence([
      prayerProbe("none-old", 4),
      prayerProbe("watch-new", 1, { severity: "watch" }),
      prayerProbe("concern-old", 3, { severity: "concern" }),
      prayerProbe("crisis", 2, { severity: "crisis", crisis: true }),
      prayerProbe("concern-new", 1, { severity: "concern" }),
      prayerProbe("watch-old", 5, { severity: "watch" }),
      prayerProbe("none-new", 1),
    ]);
    const data = await getLeaderGroupCare(LEADER, "group-demo", demo);
    const order = data.prayerBoard.flatMap((p) => {
      if (p.evidence.kind !== "prayer") return [];
      const key = p.evidence.dedupeKey.replace("test:leader-", "");
      return ["none-old", "watch-new", "concern-old", "crisis", "concern-new", "watch-old", "none-new"].includes(key)
        ? [key]
        : [];
    });
    expect(order).toEqual([
      "crisis",
      "concern-new",
      "concern-old",
      "watch-new",
      "watch-old",
      "none-new",
      "none-old",
    ]);
  });

  it("alerts only on crisis and concern prayers from the last 14 days", async () => {
    await demo.appendEvidence([
      prayerProbe("old-concern", 20, { severity: "concern" }),
      prayerProbe("old-watch", 20, { severity: "watch" }),
      prayerProbe("recent-watch", 1, { severity: "watch" }),
      prayerProbe("recent-crisis", 1, { severity: "crisis", crisis: true }),
    ]);
    const data = await getLeaderGroupCare(LEADER, "group-demo", demo);
    const alertKeys = data.prayerAlerts.map((p) => p.evidence.dedupeKey);
    expect(alertKeys).toContain("test:leader-recent-crisis");
    expect(alertKeys).not.toContain("test:leader-recent-watch");
    expect(alertKeys).not.toContain("test:leader-old-concern");
    expect(alertKeys).not.toContain("test:leader-old-watch");
    expect(alertKeys).toContain("prayer:ev-prayer-1");
    expect(alertKeys).not.toContain("prayer:ev-prayer-5");
    const tiers = data.prayerAlerts.map((p) => (p.evidence.kind === "prayer" ? p.evidence.severity : null));
    expect(tiers.every((t) => t === "crisis" || t === "concern")).toBe(true);

    await demo.appendEvidence([
      {
        ...prayerProbe("g2-watch", 1, { severity: "watch" }),
        groupId: "group-demo-2",
      },
    ]);
    const g2 = await getLeaderGroupCare(
      { ...LEADER, id: "user-leader-2", email: "leader2@example.org", display_name: "May Chan" },
      "group-demo-2",
      demo,
    );
    expect(g2.prayerAlerts).toEqual([]);
  });

  it("creates a reach-out follow-up with a generic title and never copies the prayer body", async () => {
    const body = "secret prayer body that must not be copied";
    await demo.appendEvidence([
      prayerProbe("named", 1, {
        severity: "concern",
        body,
        author: { role: "member", displayName: "Ka Yan" },
      }),
      prayerProbe("anon", 1, { severity: "concern", body }),
    ]);
    const evidence = await demo.listGroupEvidence("group-demo");
    const named = evidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:leader-named");
    const anon = evidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:leader-anon");
    expect(named).toBeDefined();
    expect(anon).toBeDefined();
    if (!named || !anon) return;

    const title = "Reach out after prayer alert";
    const result = await createPrayerReachOut(
      "group-demo",
      LEADER,
      named.id,
      { dueAt: "2027-01-10", title },
      demo,
    );
    expect(result).toEqual({ ok: true });
    const anonymousResult = await createPrayerReachOut(
      "group-demo",
      LEADER,
      anon.id,
      { dueAt: "2027-01-11", title },
      demo,
    );
    expect(anonymousResult).toEqual({ ok: true });

    const followUps = (await demo.listGroupEvidence("group-demo")).filter(
      (e): e is Extract<Evidence, { kind: "follow_up" }> => e.kind === "follow_up" && e.title === title,
    );
    const namedFollowUp = followUps.find((f) => f.subject === "Ka Yan");
    const anonymousFollowUp = followUps.find((f) => f.subject === null);
    expect(namedFollowUp).toBeDefined();
    expect(anonymousFollowUp).toBeDefined();
    for (const followUp of [namedFollowUp, anonymousFollowUp]) {
      if (!followUp) continue;
      expect(followUp.shareWithPastor).toBe(false);
      expect(followUp.status).toBe("open");
      expect(JSON.stringify(followUp)).not.toContain(body);
      expect(followUp.title).not.toContain(body);
    }

    expect(
      await createPrayerReachOut("group-demo", LEADER, named.id, { dueAt: "not-a-date", title }, demo),
    ).toEqual({ ok: false, error: "invalid" });
    expect(
      await createPrayerReachOut("group-demo", LEADER, "missing-prayer", { dueAt: "2027-01-10", title }, demo),
    ).toEqual({ ok: false, error: "invalid" });
    await expect(
      createPrayerReachOut("group-demo-2", LEADER, named.id, { dueAt: "2027-01-10", title }, demo),
    ).rejects.toThrow();
  });

  it("includes the group journey on leader and pastor group care reads", async () => {
    const leaderData = await getLeaderGroupCare(LEADER, "group-demo", demo);
    expect(leaderData.journey.weeks).toHaveLength(12);
    expect(leaderData.journey.hasActivity).toBe(true);
    const pastorData = await getPastorGroupCare(PASTOR, "group-demo", demo);
    expect(pastorData.journey.weeks).toHaveLength(12);
    expect(pastorData.journey.hasActivity).toBe(true);
    const postedTotal = pastorData.journey.weeks.reduce((n, w) => n + w.prayersPosted, 0);
    expect(postedTotal).toBeGreaterThanOrEqual(1);
    for (const w of pastorData.journey.weeks) {
      expect(Object.keys(w).sort()).toEqual([
        "avgComposite",
        "checkins",
        "prayersAnswered",
        "prayersPosted",
        "weekEnd",
        "weekStart",
      ]);
    }
    expect(JSON.stringify(pastorData.journey)).not.toContain("wrestling with doubt");
  });
});
