import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser, Group } from "../../data/types";
import { analyzeCare } from "../engine";
import { projectForViewer, visibleTimeline, type CareViewer } from "../privacy";
import { getPastorCareOverview } from "../service";
import {
  buildAttentionQueue,
  type AttentionQueueItem,
  type QueueReason,
  type TriageFollowUp,
  type TriageGroupInput,
} from "../triage";
import type { CareAnalysis, CareStats, Evidence, FollowUpStatus, NewEvidence, Signal } from "../types";
import { NOW, careNote, checkin, daysAgo, followUp, prayer, supportRequest } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-triage-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const PASTOR: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

type AnalysisOpts = Partial<Omit<CareAnalysis, "stats">> & { stats?: Partial<CareStats> };

function analysisOf(signals: Signal[] = [], opts: AnalysisOpts = {}): CareAnalysis {
  const { stats: statOverrides, ...rest } = opts;
  return {
    generatedAt: NOW,
    windowDays: 28,
    severity: "ok",
    signals,
    themes: [],
    suggestions: [],
    stats: {
      checkins: 0,
      lowCheckins: 0,
      avgComposite: null,
      openFollowUps: 0,
      overdueFollowUps: 0,
      openPrayers: 0,
      sharedPrayers: 0,
      latestAttendanceRate: null,
      hubRecords: 0,
      crisisFlags: 0,
      ...statOverrides,
    },
    suppressed: false,
    summary: { en: "Summary.", zh: "摘要。" },
    ...rest,
  };
}

function signal(code: Signal["code"], level: Signal["level"], evidenceIds: string[] = ["e1"]): Signal {
  switch (code) {
    case "crisis":
      return { code, level: "crisis", evidenceIds };
    case "support_request":
      return { code, level: "concern", evidenceIds };
    case "prayer_concern":
      return { code, level: "concern", evidenceIds, count: evidenceIds.length };
    case "contact_request":
      return { code, level: "watch", evidenceIds };
    case "low_trend":
      return { code, level: "concern", evidenceIds, recentAvg: 2, priorAvg: null, recentCount: 3, lowRatio: 1 };
    case "leader_capacity":
      return { code, level: "watch", evidenceIds, count: 2 };
    case "attendance_drop":
      return {
        code,
        level: level === "concern" ? "concern" : "watch",
        evidenceIds,
        eventKind: "service",
        priorAvg: 10,
        recentAvg: 5,
        dropPct: 0.5,
      };
    case "overdue_follow_ups":
      return {
        code,
        level: level === "concern" ? "concern" : "watch",
        evidenceIds,
        count: 1,
        oldestDays: 8,
      };
  }
}

function groupInput(
  groupId: string,
  opts: {
    name?: string;
    analysis?: CareAnalysis;
    openSupportRequests?: number;
    followUps?: TriageFollowUp[];
  } = {},
): TriageGroupInput {
  return {
    groupId,
    groupName: opts.name ?? groupId,
    analysis: opts.analysis ?? analysisOf(),
    openSupportRequests: opts.openSupportRequests ?? 0,
    followUps: opts.followUps ?? [],
  };
}

function queueFollowUp(id: string, title: string, status: FollowUpStatus, dueAt: string): TriageFollowUp {
  return { id, title, status, dueAt };
}

function projectedInput(groupId: string, groupName: string, evidence: Evidence[]): TriageGroupInput {
  const analysis = analyzeCare(evidence, { now: NOW, scope: "pastor" });
  const viewer: CareViewer = { role: "pastor", userId: PASTOR.id, groupId };
  const timeline = visibleTimeline(viewer, evidence);
  const followUps = timeline.flatMap((p) =>
    p.evidence.kind === "follow_up" && !p.redacted
      ? [{ id: p.evidence.id, title: p.evidence.title, status: p.evidence.status, dueAt: p.evidence.dueAt }]
      : [],
  );
  const openSupportRequests = timeline.filter(
    (p) => p.evidence.kind === "support_request" && p.evidence.status === "open",
  ).length;
  return { groupId, groupName, analysis, openSupportRequests, followUps };
}

function groupItems(items: AttentionQueueItem[]) {
  return items.filter((item) => item.kind === "group");
}

describe("buildAttentionQueue", () => {
  it("returns an empty queue when there are no groups", () => {
    expect(buildAttentionQueue([], NOW)).toEqual([]);
  });

  it("includes open and contacted follow-ups, excludes done and assigns reasons including invalid due dates", () => {
    const group = groupInput("group-a", {
      name: "Group A",
      analysis: analysisOf([signal("support_request", "concern")], { severity: "concern" }),
      followUps: [
        queueFollowUp("f-overdue-open", "Overdue open", "open", daysAgo(2)),
        queueFollowUp("f-overdue-contacted", "Overdue contacted", "contacted", daysAgo(1)),
        queueFollowUp("f-due-now", "Open next", "open", NOW),
        queueFollowUp("f-contacted-future", "Contacted later", "contacted", "2026-12-20T12:00:00.000Z"),
        queueFollowUp("f-invalid", "Invalid date", "open", "not-a-date"),
        queueFollowUp("f-empty", "Empty contacted", "contacted", ""),
        queueFollowUp("f-done", "Done item", "done", daysAgo(3)),
      ],
    });

    const items = buildAttentionQueue([group], NOW);

    expect(items.map((item) => item.id)).toEqual([
      "group:group-a",
      "f-overdue-open",
      "f-overdue-contacted",
      "f-due-now",
      "f-contacted-future",
      "f-empty",
      "f-invalid",
    ]);
    expect(items[0]).toEqual({
      kind: "group",
      id: "group:group-a",
      groupId: "group-a",
      groupName: "Group A",
      severity: "concern",
      reason: { kind: "signal", code: "support_request" },
    });
    expect(items.find((item) => item.id === "f-overdue-open")).toMatchObject({
      kind: "follow_up",
      status: "open",
      overdue: true,
      severity: "concern",
      reason: { kind: "overdue_follow_up" },
    });
    expect(items.find((item) => item.id === "f-overdue-contacted")).toMatchObject({
      status: "contacted",
      overdue: true,
      reason: { kind: "overdue_follow_up" },
    });
    expect(items.find((item) => item.id === "f-due-now")).toMatchObject({
      status: "open",
      overdue: false,
      reason: { kind: "open_follow_up" },
    });
    expect(items.find((item) => item.id === "f-contacted-future")).toMatchObject({
      status: "contacted",
      overdue: false,
      reason: { kind: "contacted_follow_up" },
    });
    expect(items.find((item) => item.id === "f-invalid")).toMatchObject({
      status: "open",
      overdue: false,
      reason: { kind: "open_follow_up" },
    });
    expect(items.find((item) => item.id === "f-empty")).toMatchObject({
      status: "contacted",
      overdue: false,
      reason: { kind: "contacted_follow_up" },
    });
    expect(items.some((item) => item.id === "f-done")).toBe(false);
  });

  it("uses the top analysis signal for the group reason and steady when there are no signals", () => {
    const signals = [signal("crisis", "crisis"), signal("support_request", "concern")];
    const active = buildAttentionQueue(
      [groupInput("g-active", { analysis: analysisOf(signals, { severity: "crisis" }) })],
      NOW,
    );
    expect(active[0].reason).toEqual({ kind: "signal", code: "crisis" });

    const steady = buildAttentionQueue([groupInput("g-steady", { analysis: analysisOf() })], NOW);
    expect(steady[0].reason).toEqual({ kind: "steady" });
  });

  it("orders severity bands crisis before concern before watch before ok", () => {
    const items = buildAttentionQueue(
      [
        groupInput("g-ok", { name: "A", analysis: analysisOf([], { severity: "ok" }) }),
        groupInput("g-watch", { name: "A", analysis: analysisOf([signal("contact_request", "watch")], { severity: "watch" }) }),
        groupInput("g-concern", { name: "A", analysis: analysisOf([signal("support_request", "concern")], { severity: "concern" }) }),
        groupInput("g-crisis", { name: "A", analysis: analysisOf([signal("crisis", "crisis")], { severity: "crisis" }) }),
      ],
      NOW,
    );
    expect(groupItems(items).map((item) => item.groupId)).toEqual([
      "g-crisis",
      "g-concern",
      "g-watch",
      "g-ok",
    ]);
  });

  it("applies every tie-breaker in order down to the final group id comparison", () => {
    const base = (stats: Partial<CareStats> = {}) =>
      analysisOf([], { severity: "watch", stats: { crisisFlags: 1, ...stats } });
    const groups = [
      groupInput("g-flags", { name: "Zeta", analysis: base({ crisisFlags: 2 }) }),
      groupInput("g-support", { name: "Zeta", analysis: base(), openSupportRequests: 5 }),
      groupInput("g-overdue-count", {
        name: "Zeta",
        analysis: base({ overdueFollowUps: 4 }),
        openSupportRequests: 2,
      }),
      groupInput("g-oldest", {
        name: "Zeta",
        analysis: base({ overdueFollowUps: 1 }),
        openSupportRequests: 2,
        followUps: [queueFollowUp("f-old", "Old", "open", daysAgo(10))],
      }),
      groupInput("g-beta", {
        name: "Alpha",
        analysis: base({ overdueFollowUps: 1 }),
        openSupportRequests: 2,
      }),
      groupInput("g-alpha", {
        name: "Alpha",
        analysis: base({ overdueFollowUps: 1 }),
        openSupportRequests: 2,
      }),
      groupInput("g-alpha-id", {
        name: "Alpha",
        analysis: base({ overdueFollowUps: 1 }),
        openSupportRequests: 2,
      }),
    ];

    const items = buildAttentionQueue(groups, NOW);

    expect(groupItems(items).map((item) => item.groupId)).toEqual([
      "g-flags",
      "g-support",
      "g-overdue-count",
      "g-oldest",
      "g-alpha",
      "g-alpha-id",
      "g-beta",
    ]);
  });

  it("keeps follow-ups after their group with inherited severity and overdue-first ordering", () => {
    const items = buildAttentionQueue(
      [
        groupInput("g-concern", {
          name: "Concern Group",
          analysis: analysisOf([signal("support_request", "concern")], { severity: "concern" }),
          followUps: [
            queueFollowUp("f-overdue-late", "Beta", "open", daysAgo(2)),
            queueFollowUp("f-overdue-early", "Zeta", "contacted", daysAgo(3)),
            queueFollowUp("f-not-overdue-late", "Alpha", "open", "2026-12-20T12:00:00.000Z"),
            queueFollowUp("f-not-overdue-early", "Zeta", "contacted", "2026-12-19T12:00:00.000Z"),
            queueFollowUp("f-invalid-b", "A", "open", ""),
            queueFollowUp("f-invalid", "A", "open", "bad-date"),
            queueFollowUp("f-invalid-c", "B", "open", "bad-date"),
            queueFollowUp("f-title-b", "Alpha", "open", "2026-12-21T12:00:00.000Z"),
            queueFollowUp("f-title-a", "Alpha", "open", "2026-12-21T12:00:00.000Z"),
            queueFollowUp("f-done", "Done", "done", daysAgo(5)),
          ],
        }),
        groupInput("g-crisis", {
          name: "Crisis Group",
          analysis: analysisOf([signal("crisis", "crisis")], { severity: "crisis" }),
        }),
      ],
      NOW,
    );

    expect(items.map((item) => item.id)).toEqual([
      "group:g-crisis",
      "group:g-concern",
      "f-overdue-early",
      "f-overdue-late",
      "f-not-overdue-early",
      "f-not-overdue-late",
      "f-title-a",
      "f-title-b",
      "f-invalid",
      "f-invalid-b",
      "f-invalid-c",
    ]);
    for (const item of items) {
      if (item.kind !== "follow_up") continue;
      expect(item.groupId).toBe("g-concern");
      expect(item.groupName).toBe("Concern Group");
      expect(item.severity).toBe("concern");
    }
  });

  it("keeps reasons and ordering identical when analysis summary wording changes", () => {
    const signals = [signal("support_request", "concern")];
    const base = groupInput("g-1", {
      name: "Group One",
      analysis: analysisOf(signals, { severity: "concern", summary: { en: "A polished summary.", zh: "摘要甲。" } }),
      followUps: [queueFollowUp("f-1", "Follow up", "open", daysAgo(1))],
    });
    const reworded = {
      ...base,
      analysis: {
        ...base.analysis,
        summary: { en: "A different AI summary with extra detail.", zh: "另一個摘要。" },
      },
    };

    const queueA = buildAttentionQueue([base], NOW);
    const queueB = buildAttentionQueue([reworded], NOW);
    const shape = (items: AttentionQueueItem[]) =>
      items.map(({ id, severity, reason }) => ({ id, severity, reason }));
    expect(shape(queueB)).toEqual(shape(queueA));
  });

  it("returns only safe fields and drops extra input properties", () => {
    const unsafeGroup = {
      ...groupInput("g-safe", {
        name: "Safe Group",
        analysis: analysisOf([signal("crisis", "crisis")], {
          severity: "crisis",
          themes: [{ tag: "anxiety", count: 4 }],
          summary: { en: "Secret summary text", zh: "秘密摘要" },
          stats: { crisisFlags: 2, checkins: 7 },
        }),
        followUps: [
          {
            id: "f-safe",
            title: "Safe follow-up",
            status: "open",
            dueAt: daysAgo(1),
            subject: "Secret Subject",
            shareWithPastor: true,
          } as TriageFollowUp,
        ],
      }),
      rawEvidence: [{ note: "private note", displayName: "Secret Name" }],
    } as TriageGroupInput;

    const items = buildAttentionQueue([unsafeGroup], NOW);
    const serialized = JSON.stringify(items);

    for (const secret of [
      "Secret summary text",
      "秘密摘要",
      "anxiety",
      "Secret Subject",
      "Secret Name",
      "private note",
      "rawEvidence",
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(Object.keys(items[0]).sort()).toEqual(["groupId", "groupName", "id", "kind", "reason", "severity"]);
    expect(Object.keys(items[1]).sort()).toEqual([
      "dueAt",
      "groupId",
      "groupName",
      "id",
      "kind",
      "overdue",
      "reason",
      "severity",
      "status",
      "title",
    ]);
    expect(items.map((item) => item.reason as QueueReason)).toEqual([
      { kind: "signal", code: "crisis" },
      { kind: "overdue_follow_up" },
    ]);
  });
});

describe("triage privacy projection and cohort suppression", () => {
  it("projects pastor-visible evidence before queue input mapping and never leaks hidden member details", () => {
    const evidence: Evidence[] = [
      { ...followUp("fu-shared", 2, { shareWithPastor: true }), title: "Shared follow-up" },
      {
        ...followUp("fu-unshared", 1, { shareWithPastor: false }),
        title: "Unshared follow-up title",
        subject: "Hidden Subject",
      },
      checkin("ci-crisis", 1, {
        crisis: true,
        wantsContact: true,
        note: "private crisis note",
        themes: { secretTheme: 2 },
        author: { role: "member", displayName: "Secret Name", shareWithLeader: false, shareWithPastor: false },
      }),
      prayer("pr-crisis", 1, {
        crisis: true,
        body: "private prayer body",
        themes: { secretTheme: 1 },
        author: { role: "member", displayName: "Secret Name" },
      }),
      careNote("note-shared", 1, { shareWithPastor: true, subject: "Secret Subject", body: "private care note" }),
      { ...supportRequest("sr-open", 1), message: "private support message" },
    ];

    const viewer: CareViewer = { role: "pastor", userId: PASTOR.id, groupId: "group-demo" };
    const timeline = visibleTimeline(viewer, evidence);
    expect(timeline.some((p) => p.evidence.id === "fu-unshared")).toBe(false);
    expect(
      timeline
        .filter((p) => p.evidence.id === "ci-crisis" || p.evidence.id === "pr-crisis")
        .every((p) => p.redacted && p.displayName === null && p.body === null),
    ).toBe(true);

    const input = projectedInput("group-demo", "Demo Group", evidence);
    expect(input.followUps).toEqual([
      {
        id: "fu-shared",
        title: "Shared follow-up",
        status: "open",
        dueAt: daysAgo(1),
      },
    ]);
    expect(input.openSupportRequests).toBe(1);

    const queue = buildAttentionQueue([input], NOW);
    expect(queue.map((item) => item.id)).toEqual(["group:group-demo", "fu-shared"]);
    expect(queue[0].reason).toEqual({ kind: "signal", code: "crisis" });

    const serialized = JSON.stringify(queue);
    for (const secret of [
      "Secret Name",
      "private crisis note",
      "private prayer body",
      "private care note",
      "Secret Subject",
      "private support message",
      "Unshared follow-up title",
      "Hidden Subject",
      "secretTheme",
      "wantsContact",
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(Object.keys(queue[0]).sort()).toEqual(["groupId", "groupName", "id", "kind", "reason", "severity"]);
    expect(Object.keys(queue[1]).sort()).toEqual([
      "dueAt",
      "groupId",
      "groupName",
      "id",
      "kind",
      "overdue",
      "reason",
      "severity",
      "status",
      "title",
    ]);
  });

  it("exposes no average, theme, check-in count or summary detail for a suppressed cohort", () => {
    const evidence: Evidence[] = [
      checkin("ci-one", 1, {
        themes: { anxiety: 3 },
        note: "Secret note",
        author: { role: "member", displayName: "Secret Name", shareWithLeader: true, shareWithPastor: true },
      }),
      prayer("pr-one", 2, {
        themes: { anxiety: 2 },
        body: "Secret prayer",
        shareWithPastor: true,
      }),
    ];

    const input = projectedInput("group-small", "Small Group", evidence);
    expect(input.analysis.suppressed).toBe(true);
    expect(input.analysis.stats.avgComposite).toBeNull();
    expect(input.analysis.stats.checkins).toBe(1);
    expect(input.analysis.themes).toContainEqual({ tag: "anxiety", count: 5 });

    const queue = buildAttentionQueue([input], NOW);
    const serialized = JSON.stringify(queue);
    expect(queue).toHaveLength(1);
    expect(queue[0].reason).toEqual({ kind: "steady" });
    expect(serialized).not.toMatch(/avgComposite|checkins|themes|anxiety|Secret note|Secret prayer|summary/i);
    expect(Object.keys(queue[0]).sort()).toEqual(["groupId", "groupName", "id", "kind", "reason", "severity"]);
  });
});

describe("getPastorCareOverview", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches church evidence once, calls no per-group reads, and preserves overview data", async () => {
    const expectedEvidence = await demo.listChurchEvidence("church-demo");
    const churchSpy = vi.spyOn(demo.care, "listChurchEvidence");
    const groupSpy = vi.spyOn(demo.care, "listGroupEvidence");

    const data = await getPastorCareOverview(PASTOR, demo);

    expect(churchSpy).toHaveBeenCalledTimes(1);
    expect(churchSpy).toHaveBeenCalledWith("church-demo");
    expect(groupSpy).not.toHaveBeenCalled();

    expect(data.church?.id).toBe("church-demo");
    expect(data.groups.map((summary) => summary.group.id)).toEqual(["group-demo", "group-demo-2"]);
    expect(data.groups[0].leaderName).toBe("Leader Demo");
    expect(data.groups[1].leaderName).toBe("May Chan");
    expect(data.groups[0].prayers.map((p) => p.evidence.id).sort()).toEqual(["ev-prayer-1", "ev-prayer-4"]);
    expect(data.groups[1].prayers.map((p) => p.evidence.id).sort()).toEqual(["ev-prayer-g2-1", "ev-prayer-g2-2"]);
    expect(data.groups[0].supportRequests.map((p) => p.evidence.id)).toEqual(["ev-support-1"]);
    expect(data.groups[1].supportRequests).toEqual([]);
    expect(data.groups[0].timelineCount).toBeGreaterThan(0);
    const projectedLinked = expectedEvidence.filter(
      (e) => projectForViewer({ role: "pastor", userId: PASTOR.id, groupId: e.groupId ?? "" }, e) !== null,
    ).length;
    expect(projectedLinked).toBeLessThan(expectedEvidence.length);
    expect(data.hub).toEqual({ linkedRecords: projectedLinked, connectorRuns: 4 });
  });

  it("ignores unshared non-crisis concern prayers in pastor overview analysis and queue without leaking content", async () => {
    const before = await getPastorCareOverview(PASTOR, demo);
    const probe: NewEvidence = {
      dedupeKey: "test:unshared-concern-prayer",
      churchId: "church-demo",
      groupId: "group-demo-2",
      occurredAt: NOW,
      source: { kind: "native", channel: "prayer" },
      kind: "prayer",
      body: "Unshared secret concern body",
      themes: { secretTheme: 1 },
      author: { role: "member", displayName: "Secret Person" },
      visibility: "leaders",
      shareWithPastor: false,
      status: "open",
      answeredAt: null,
      prayedCount: 0,
      crisis: false,
      severity: "concern",
      consentVersion: null,
    };
    await demo.appendEvidence([probe]);
    const data = await getPastorCareOverview(PASTOR, demo);
    const summary = data.groups.find((g) => g.group.id === "group-demo-2");
    const beforeSummary = before.groups.find((g) => g.group.id === "group-demo-2");
    expect(summary?.analysis.severity).toBe(beforeSummary?.analysis.severity);
    expect(summary?.analysis.signals).toEqual(beforeSummary?.analysis.signals);
    expect(summary?.analysis.suggestions).toEqual(beforeSummary?.analysis.suggestions);
    expect(summary?.prayers.map((p) => p.evidence.id)).toEqual(beforeSummary?.prayers.map((p) => p.evidence.id));
    expect(data.queue).toEqual(before.queue);
    expect(data.hub.linkedRecords).toBe(before.hub.linkedRecords);

    const serialized = JSON.stringify(data);
    for (const secret of [
      "Unshared secret concern body",
      "Secret Person",
      "secretTheme",
      "test:unshared-concern-prayer",
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("buildAttentionQueue ignores prayer_concern-only groups for rank, severity and reason", () => {
    const withConcern = groupInput("g-concern-only", {
      analysis: analysisOf([signal("prayer_concern", "concern")], { severity: "concern" }),
    });
    const baseline = buildAttentionQueue([withConcern], NOW);
    expect(baseline).toHaveLength(1);
    expect(baseline[0]).toMatchObject({ kind: "group", severity: "ok", reason: { kind: "steady" } });

    const comparison = [
      groupInput("g-steady", { name: "Alpha", analysis: analysisOf() }),
      groupInput("g-concern", { name: "Beta", analysis: analysisOf([signal("prayer_concern", "concern")], { severity: "concern" }) }),
      groupInput("g-watch", { name: "Gamma", analysis: analysisOf([signal("contact_request", "watch")], { severity: "watch" }) }),
    ];
    const withoutPrayerConcern = [
      groupInput("g-steady", { name: "Alpha", analysis: analysisOf() }),
      groupInput("g-concern", { name: "Beta", analysis: analysisOf() }),
      groupInput("g-watch", { name: "Gamma", analysis: analysisOf([signal("contact_request", "watch")], { severity: "watch" }) }),
    ];
    expect(buildAttentionQueue(comparison, NOW)).toEqual(buildAttentionQueue(withoutPrayerConcern, NOW));
    expect(JSON.stringify(buildAttentionQueue(comparison, NOW))).not.toContain("prayer_concern");
  });

  it("buildAttentionQueue falls back to remaining signals for severity and reason when prayer_concern is present", () => {
    const mixed = groupInput("g-mixed", {
      analysis: analysisOf(
        [signal("prayer_concern", "concern"), signal("contact_request", "watch")],
        { severity: "concern" },
      ),
    });
    const items = buildAttentionQueue([mixed], NOW);
    expect(items[0]).toMatchObject({
      kind: "group",
      severity: "watch",
      reason: { kind: "signal", code: "contact_request" },
    });
    const withSharedFollowUp = buildAttentionQueue(
      [
        groupInput("g-follow", {
          analysis: analysisOf([signal("prayer_concern", "concern")], { severity: "concern" }),
          followUps: [queueFollowUp("fu-1", "Call member", "open", "2026-12-16T00:00:00.000Z")],
        }),
      ],
      NOW,
    );
    expect(withSharedFollowUp.every((i) => i.severity === "ok")).toBe(true);
  });

  it("returns the seeded ranked queue with shared active follow-ups and without done or unshared items", async () => {
    const data = await getPastorCareOverview(PASTOR, demo);

    expect(data.queue.map((item) => item.id)).toEqual([
      "group:group-demo",
      "ev-followup-1",
      "group:group-demo-2",
    ]);
    expect(data.queue[0]).toMatchObject({
      kind: "group",
      groupId: "group-demo",
      severity: "crisis",
      reason: { kind: "signal", code: "crisis" },
    });
    expect(data.queue[1]).toMatchObject({
      kind: "follow_up",
      id: "ev-followup-1",
      groupId: "group-demo",
      severity: "crisis",
      status: "open",
      overdue: true,
      reason: { kind: "overdue_follow_up" },
    });
    expect(data.queue[2]).toMatchObject({
      kind: "group",
      groupId: "group-demo-2",
      severity: "ok",
      reason: { kind: "steady" },
    });

    const serialized = JSON.stringify(data.queue);
    for (const secret of [
      "Send study guide to Grace",
      "Welcome call to new member",
      "Some days I feel hopeless",
      "Hospital visit follow-up",
      "I feel under-equipped to support a member walking through grief.",
      "Ka Yan",
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("excludes groups from another church even if the repo returns them", async () => {
    const otherGroup: Group = {
      id: "group-other-church",
      church_id: "church-other",
      leader_id: "leader-other",
      name: "Other Church Group",
      locale: "en",
      has_rightnow_access: false,
      created_at: NOW,
    };
    const repo = Object.assign(Object.create(demo) as DemoRepo, {
      listGroups: async (user: AppUser) => [...(await demo.listGroups(user)), otherGroup],
    });

    const data = await getPastorCareOverview(PASTOR, repo);

    expect(data.groups.map((summary) => summary.group.id)).toEqual(["group-demo", "group-demo-2"]);
    expect(data.queue.map((item) => item.id)).toEqual([
      "group:group-demo",
      "ev-followup-1",
      "group:group-demo-2",
    ]);
    expect(JSON.stringify(data)).not.toContain("Other Church Group");
  });
});
