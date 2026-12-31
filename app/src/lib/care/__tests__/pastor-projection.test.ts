import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser, Repo } from "../../data/types";
import { projectForViewer } from "../privacy";
import { createFollowUp, getHubPageData, getLeaderGroupCare, getLeaderGroupSnapshots, getPastorCareOverview, getPastorGroupCare } from "../service";
import { prayerSeverityOf, type Evidence, type NewEvidence } from "../types";
import { NOW, answers, daysAgo } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-projection-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const PASTOR: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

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

function redactedPastor(evidence: Evidence): Evidence | null {
  if (evidence.kind === "follow_up" || evidence.kind === "care_note") {
    return evidence.shareWithPastor ? evidence : null;
  }
  if (evidence.kind === "checkin") {
    if (evidence.author.shareWithPastor) return evidence;
    if (!evidence.crisis) return null;
    return {
      ...evidence,
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
      answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
      note: null,
      themes: {},
      wantsContact: false,
    };
  }
  if (evidence.kind === "prayer") {
    if (evidence.shareWithPastor) return evidence;
    if (evidence.crisis) {
      return {
        ...evidence,
        author: { role: "member", displayName: null },
        body: "",
        themes: {},
        shareWithPastor: false,
        visibility: "leaders",
      };
    }
    const tier = prayerSeverityOf(evidence);
    if (tier === "watch" || tier === "concern") {
      return {
        ...evidence,
        author: { role: "member", displayName: null },
        body: "",
        themes: {},
        shareWithPastor: false,
        visibility: "leaders",
        aggregateOnly: true,
      };
    }
    return null;
  }
  return evidence;
}

function redactedLeader(evidence: Evidence, userId: string): Evidence | null {
  if (evidence.kind !== "checkin") return evidence;
  if (evidence.author.role === "leader") return evidence.author.userId === userId ? evidence : null;
  if (evidence.author.shareWithLeader) return evidence;
  if (!(evidence.crisis || evidence.wantsContact)) return null;
  return {
    ...evidence,
    author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
    answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
    note: null,
    themes: {},
    wantsContact: false,
  };
}

function hostedRepo(demo: DemoRepo, viewer: { role: "pastor"; userId: string } | { role: "leader"; userId: string }): Repo {
  const source = demo.care;
  const project = (rows: Evidence[]) =>
    rows
      .map((e) => (viewer.role === "pastor" ? redactedPastor(e) : redactedLeader(e, viewer.userId)))
      .filter((e): e is Evidence => e !== null);
  const care = new Proxy(source, {
    get(target, prop, receiver) {
      if (prop === "listChurchEvidence") {
        return async (churchId: string) => project(await target.listChurchEvidence(churchId));
      }
      if (prop === "listGroupEvidence") {
        return async (groupId: string) => project(await target.listGroupEvidence(groupId));
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return new Proxy(demo, {
    get(target, prop, receiver) {
      if (prop === "care") return care;
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

describe("privacy-projected service read paths", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(NOW), toFake: ["Date"] });
    resetDemoDb();
    demo = new DemoRepo();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("ignores an unshared past-due follow-up in pastor overview, queue, group care and hub", async () => {
    const beforeOverview = await getPastorCareOverview(PASTOR, demo);
    const beforeGroup = await getPastorGroupCare(PASTOR, "group-demo-2", demo);
    const beforeHub = await getHubPageData(PASTOR, demo);

    const title = "Unshared overdue probe";
    expect(
      await createFollowUp(
        "group-demo-2",
        LEADER_TWO,
        { title, dueAt: daysAgo(10), shareWithPastor: false },
        "leader",
        demo,
      ),
    ).toEqual({ ok: true });
    const stored = (await demo.listGroupEvidence("group-demo-2")).find(
      (e): e is Extract<Evidence, { kind: "follow_up" }> => e.kind === "follow_up" && e.title === title,
    );
    expect(stored).toBeDefined();

    const overview = await getPastorCareOverview(PASTOR, demo);
    const summary = overview.groups.find((g) => g.group.id === "group-demo-2");
    expect(summary).toBeDefined();
    expect(summary?.analysis.severity).toBe("ok");
    expect(summary?.analysis.signals).toEqual([]);
    expect(summary?.analysis.stats.openFollowUps).toBe(0);
    expect(summary?.analysis.stats.overdueFollowUps).toBe(0);

    expect(overview.queue.filter((item) => item.groupId === "group-demo-2")).toEqual([
      {
        kind: "group",
        id: "group:group-demo-2",
        groupId: "group-demo-2",
        groupName: "Friday Women's Group",
        severity: "ok",
        reason: { kind: "steady" },
      },
    ]);
    expect(JSON.stringify(overview.queue)).not.toContain(title);
    expect(overview.hub.linkedRecords).toBe(beforeOverview.hub.linkedRecords);

    const group = await getPastorGroupCare(PASTOR, "group-demo-2", demo);
    expect(group.analysis).toEqual(beforeGroup.analysis);
    expect(group.trend).toEqual(beforeGroup.trend);
    expect(group.timeline.some((p) => p.evidence.id === stored?.id)).toBe(false);

    const hub = await getHubPageData(PASTOR, demo);
    expect(hub.stats.openFollowUps).toBe(beforeHub.stats.openFollowUps);
    expect(hub.stats.linkedRecords).toBe(beforeHub.stats.linkedRecords);
    expect(hub.timeline.some((p) => p.evidence.id === stored?.id)).toBe(false);

    const raw = await demo.listChurchEvidence("church-demo");
    const projected = raw
      .map((e) => projectForViewer({ role: "pastor", userId: PASTOR.id, groupId: e.groupId ?? "" }, e))
      .filter((p): p is NonNullable<typeof p> => p !== null);
    expect(hub.stats.linkedRecords).toBe(projected.length);
    expect(hub.stats.openFollowUps).toBe(
      projected.filter(
        (p) =>
          p.evidence.kind === "follow_up" &&
          !p.redacted &&
          (p.evidence.status === "open" || p.evidence.status === "contacted"),
      ).length,
    );
    expect(overview.hub.linkedRecords).toBe(hub.stats.linkedRecords);
  });

  it("returns identical pastor read models for raw demo and hosted-style evidence_for_pastor rows", async () => {
    expect(
      await createFollowUp(
        "group-demo-2",
        LEADER_TWO,
        { title: "Unshared overdue parity probe", dueAt: daysAgo(10), shareWithPastor: false },
        "leader",
        demo,
      ),
    ).toEqual({ ok: true });

    const hosted = hostedRepo(demo, { role: "pastor", userId: PASTOR.id });

    expect(await getPastorCareOverview(PASTOR, hosted)).toEqual(await getPastorCareOverview(PASTOR, demo));
    expect(await getPastorGroupCare(PASTOR, "group-demo", hosted)).toEqual(await getPastorGroupCare(PASTOR, "group-demo", demo));
    expect(await getPastorGroupCare(PASTOR, "group-demo-2", hosted)).toEqual(
      await getPastorGroupCare(PASTOR, "group-demo-2", demo),
    );
    expect(await getHubPageData(PASTOR, hosted)).toEqual(await getHubPageData(PASTOR, demo));
  });

  it("aggregates unshared watch and concern prayers for pastor analysis and journey without displaying them", async () => {
    const beforeOverview = await getPastorCareOverview(PASTOR, demo);
    const beforeGroup = await getPastorGroupCare(PASTOR, "group-demo", demo);
    const beforeSummary = beforeOverview.groups.find((g) => g.group.id === "group-demo");
    expect(beforeSummary).toBeDefined();

    const probe = (
      dedupeKey: string,
      severity: "watch" | "concern",
      body: string,
      status: "open" | "answered",
    ): NewEvidence => ({
      dedupeKey,
      churchId: "church-demo",
      groupId: "group-demo",
      occurredAt: NOW,
      source: { kind: "native", channel: "prayer" },
      kind: "prayer",
      body,
      themes: { secretTheme: 3 },
      author: { role: "member", displayName: "Secret Person" },
      visibility: "group",
      shareWithPastor: false,
      status,
      answeredAt: status === "answered" ? NOW : null,
      prayedCount: 0,
      crisis: false,
      severity,
      consentVersion: null,
    });
    const concernBody = "unshared concern body secret";
    const watchBody = "unshared watch body secret";
    await demo.appendEvidence([
      probe("test:unshared-concern", "concern", concernBody, "answered"),
      probe("test:unshared-watch", "watch", watchBody, "open"),
    ]);
    const stored = (await demo.listGroupEvidence("group-demo")).filter(
      (e) => e.dedupeKey === "test:unshared-concern" || e.dedupeKey === "test:unshared-watch",
    );
    expect(stored).toHaveLength(2);

    const overview = await getPastorCareOverview(PASTOR, demo);
    const summary = overview.groups.find((g) => g.group.id === "group-demo");
    expect(summary?.analysis.stats.concernPrayers).toBe((beforeSummary?.analysis.stats.concernPrayers ?? 0) + 1);
    expect(summary?.analysis.stats.watchPrayers).toBe((beforeSummary?.analysis.stats.watchPrayers ?? 0) + 1);
    expect(summary?.analysis.signals.find((s) => s.code === "prayer_concern")).toMatchObject({ count: expect.any(Number) });
    expect(summary?.analysis.signals.find((s) => s.code === "prayer_watch")).toMatchObject({ count: expect.any(Number) });
    expect(summary?.prayers.some((p) => p.body === concernBody || p.body === watchBody)).toBe(false);

    const group = await getPastorGroupCare(PASTOR, "group-demo", demo);
    expect(group.timeline.some((p) => p.evidence.kind === "prayer" && (p.body === concernBody || p.body === watchBody))).toBe(false);
    expect(group.journey.milestones.some((m) => m.body === concernBody || m.body === watchBody)).toBe(false);

    const totals = (j: typeof beforeGroup.journey) =>
      j.weeks.reduce(
        (acc, w) => ({
          posted: acc.posted + w.prayersPosted,
          answered: acc.answered + w.prayersAnswered,
          concern: acc.concern + w.concernPrayers,
          watch: acc.watch + w.watchPrayers,
        }),
        { posted: 0, answered: 0, concern: 0, watch: 0 },
      );
    expect(totals(group.journey)).toEqual({
      posted: totals(beforeGroup.journey).posted + 2,
      answered: totals(beforeGroup.journey).answered + 1,
      concern: totals(beforeGroup.journey).concern + 1,
      watch: totals(beforeGroup.journey).watch + 1,
    });

    const serialized = JSON.stringify({ overview, group });
    for (const secret of [
      concernBody,
      watchBody,
      "Secret Person",
      "secretTheme",
      "aggregateOnly",
      ...stored.map((e) => e.id),
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("ignores an unshared member check-in for leader analysis and digest", async () => {
    const beforeSnapshots = await getLeaderGroupSnapshots(LEADER, demo);
    const beforeCare = await getLeaderGroupCare(LEADER, "group-demo", demo);

    const probe: NewEvidence = {
      dedupeKey: "test:probe-unshared-checkin",
      churchId: "church-demo",
      groupId: "group-demo",
      occurredAt: NOW,
      source: { kind: "native", channel: "checkin" },
      kind: "checkin",
      author: { role: "member", displayName: "Hidden Member", shareWithLeader: false, shareWithPastor: false },
      answers: answers(1, 1, 1, 1),
      note: "Private low check-in",
      themes: { anxiety: 5 },
      wantsContact: false,
      crisis: false,
    };
    await demo.appendEvidence([probe]);
    const stored = (await demo.listGroupEvidence("group-demo")).find((e) => e.dedupeKey === probe.dedupeKey);
    expect(stored).toBeDefined();

    const afterSnapshots = await getLeaderGroupSnapshots(LEADER, demo);
    expect(afterSnapshots).toEqual(beforeSnapshots);

    const afterCare = await getLeaderGroupCare(LEADER, "group-demo", demo);
    expect(afterCare.analysis).toEqual(beforeCare.analysis);
    expect(afterCare.trend).toEqual(beforeCare.trend);
    expect(afterCare.timeline.some((p) => p.evidence.id === stored?.id)).toBe(false);

    const hosted = hostedRepo(demo, { role: "leader", userId: LEADER.id });
    expect(await getLeaderGroupCare(LEADER, "group-demo", hosted)).toEqual(afterCare);
    expect(await getLeaderGroupSnapshots(LEADER, hosted)).toEqual(afterSnapshots);
  });
});
