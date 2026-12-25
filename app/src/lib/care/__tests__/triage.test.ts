import { describe, expect, it } from "vitest";
import { analyzeCare } from "../engine";
import { visibleTimeline, type CareViewer } from "../privacy";
import { buildAttentionQueue, type TriageGroupInput, type TriageItem } from "../triage";
import type { CareStats, Evidence, Severity, Signal } from "../types";
import { DAY, NOW, checkin, daysAgo, followUp, prayer, supportRequest } from "./fixtures";

const BASE_STATS: CareStats = {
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
};

function groupInput(
  id: string,
  name: string,
  opts: {
    severity?: Severity;
    stats?: Partial<CareStats>;
    signals?: Signal[];
    followUps?: TriageGroupInput["followUps"];
    leaderSupportRequests?: TriageGroupInput["leaderSupportRequests"];
  } = {},
): TriageGroupInput {
  return {
    group: { id, name },
    analysis: {
      severity: opts.severity ?? "ok",
      stats: { ...BASE_STATS, ...opts.stats },
      signals: opts.signals ?? [],
    },
    followUps: opts.followUps ?? [],
    leaderSupportRequests: opts.leaderSupportRequests ?? [],
  };
}

function daysFromNow(days: number): string {
  return new Date(Date.parse(NOW) + days * DAY).toISOString();
}

function overdueFollowUp(id: string, daysOverdue: number, title = id) {
  return { id, title, status: "open" as const, dueAt: daysAgo(daysOverdue) };
}

function groupIds(items: TriageItem[]): string[] {
  return items.flatMap((item) => (item.kind === "group" ? [item.groupId] : []));
}

function itemIds(items: TriageItem[]): string[] {
  return items.map((item) => item.id);
}

const CRISIS_SIGNAL: Signal = { code: "crisis", level: "crisis", evidenceIds: ["e1"] };
const SUPPORT_SIGNAL: Signal = { code: "support_request", level: "concern", evidenceIds: ["s1"] };
const OVERDUE_SIGNAL: Signal = {
  code: "overdue_follow_ups",
  level: "concern",
  evidenceIds: ["f1"],
  count: 2,
  oldestDays: 8,
};
const LOW_TREND_SIGNAL: Signal = {
  code: "low_trend",
  level: "concern",
  evidenceIds: ["c1"],
  recentAvg: 2,
  priorAvg: 4,
  recentCount: 4,
  lowRatio: 0.75,
};
const ATTENDANCE_SIGNAL: Signal = {
  code: "attendance_drop",
  level: "watch",
  evidenceIds: ["a1"],
  eventKind: "service",
  priorAvg: 10,
  recentAvg: 7,
  dropPct: 0.3,
};
const CONTACT_SIGNAL: Signal = { code: "contact_request", level: "watch", evidenceIds: ["c1", "c2"] };
const CAPACITY_SIGNAL: Signal = {
  code: "leader_capacity",
  level: "watch",
  evidenceIds: ["l1", "l2"],
  count: 2,
};

describe("buildAttentionQueue", () => {
  it("returns an empty queue when there are no groups", () => {
    expect(buildAttentionQueue({ groups: [], now: NOW })).toEqual([]);
  });

  it("orders groups by severity band first: crisis > concern > watch > ok", () => {
    const queue = buildAttentionQueue({
      groups: [
        groupInput("g-ok", "Alpha", { severity: "ok" }),
        groupInput("g-watch", "Beta", { severity: "watch" }),
        groupInput("g-concern", "Gamma", { severity: "concern" }),
        groupInput("g-crisis", "Delta", { severity: "crisis" }),
      ],
      now: NOW,
    });
    expect(groupIds(queue)).toEqual(["g-crisis", "g-concern", "g-watch", "g-ok"]);
  });

  it("breaks severity ties by crisis flag count, then open support, overdue count, oldest overdue days, then name", () => {
    const crisisTie = buildAttentionQueue({
      groups: [
        groupInput("low-crisis", "Alpha", { severity: "crisis", stats: { crisisFlags: 1 } }),
        groupInput("high-crisis", "Zeta", { severity: "crisis", stats: { crisisFlags: 3 } }),
      ],
      now: NOW,
    });
    expect(groupIds(crisisTie)).toEqual(["high-crisis", "low-crisis"]);

    const supportTie = buildAttentionQueue({
      groups: [
        groupInput("one-support", "Alpha", {
          severity: "watch",
          leaderSupportRequests: [{ id: "s1", leaderName: "Leader", occurredAt: daysAgo(1) }],
        }),
        groupInput("two-support", "Zeta", {
          severity: "watch",
          leaderSupportRequests: [
            { id: "s2", leaderName: "Leader", occurredAt: daysAgo(1) },
            { id: "s3", leaderName: "Leader", occurredAt: daysAgo(2) },
          ],
        }),
      ],
      now: NOW,
    });
    expect(groupIds(supportTie)).toEqual(["two-support", "one-support"]);

    const overdueCountTie = buildAttentionQueue({
      groups: [
        groupInput("one-overdue", "Alpha", {
          severity: "watch",
          followUps: [overdueFollowUp("f1", 2)],
          stats: { overdueFollowUps: 1 },
        }),
        groupInput("two-overdue", "Zeta", {
          severity: "watch",
          followUps: [overdueFollowUp("f2", 2), overdueFollowUp("f3", 3)],
          stats: { overdueFollowUps: 2 },
        }),
      ],
      now: NOW,
    });
    expect(groupIds(overdueCountTie)).toEqual(["two-overdue", "one-overdue"]);

    const oldestTie = buildAttentionQueue({
      groups: [
        groupInput("recent-overdue", "Alpha", {
          severity: "watch",
          followUps: [overdueFollowUp("f1", 2)],
          stats: { overdueFollowUps: 1 },
        }),
        groupInput("old-overdue", "Zeta", {
          severity: "watch",
          followUps: [overdueFollowUp("f2", 9)],
          stats: { overdueFollowUps: 1 },
        }),
      ],
      now: NOW,
    });
    expect(groupIds(oldestTie)).toEqual(["old-overdue", "recent-overdue"]);

    const nameTie = buildAttentionQueue({
      groups: [groupInput("z", "Zion"), groupInput("a", "Alpha")],
      now: NOW,
    });
    expect(groupIds(nameTie)).toEqual(["a", "z"]);
  });

  it("applies tie-breakers in priority order when a later tie-breaker would favour the other group", () => {
    const crisisBeatsSupport = buildAttentionQueue({
      groups: [
        groupInput("many-support", "Alpha", {
          severity: "crisis",
          stats: { crisisFlags: 1 },
          leaderSupportRequests: [
            { id: "s1", leaderName: "L", occurredAt: daysAgo(1) },
            { id: "s2", leaderName: "L", occurredAt: daysAgo(2) },
          ],
        }),
        groupInput("more-crisis", "Zeta", {
          severity: "crisis",
          stats: { crisisFlags: 2 },
        }),
      ],
      now: NOW,
    });
    expect(groupIds(crisisBeatsSupport)).toEqual(["more-crisis", "many-support"]);

    const supportBeatsOverdue = buildAttentionQueue({
      groups: [
        groupInput("many-overdue", "Alpha", {
          severity: "watch",
          followUps: [overdueFollowUp("f1", 2), overdueFollowUp("f2", 3), overdueFollowUp("f3", 4)],
        }),
        groupInput("more-support", "Zeta", {
          severity: "watch",
          leaderSupportRequests: [
            { id: "s1", leaderName: "L", occurredAt: daysAgo(1) },
            { id: "s2", leaderName: "L", occurredAt: daysAgo(2) },
          ],
        }),
      ],
      now: NOW,
    });
    expect(groupIds(supportBeatsOverdue)).toEqual(["more-support", "many-overdue"]);

    const overdueCountBeatsOldest = buildAttentionQueue({
      groups: [
        groupInput("very-old", "Alpha", {
          severity: "watch",
          followUps: [overdueFollowUp("f1", 40)],
        }),
        groupInput("two-overdue", "Zeta", {
          severity: "watch",
          followUps: [overdueFollowUp("f2", 2), overdueFollowUp("f3", 2)],
        }),
      ],
      now: NOW,
    });
    expect(groupIds(overdueCountBeatsOldest)).toEqual(["two-overdue", "very-old"]);
  });

  it("emits group, then support requests oldest first, then follow-ups earliest due first, inheriting group severity", () => {
    const group = groupInput("g1", "Alpha Group", {
      severity: "concern",
      leaderSupportRequests: [
        { id: "s-new", leaderName: "Leader New", occurredAt: daysAgo(1) },
        { id: "s-old", leaderName: "Leader Old", occurredAt: daysAgo(5) },
        { id: "s-tie-b", leaderName: "Leader Tie", occurredAt: daysAgo(3) },
        { id: "s-tie-a", leaderName: "Leader Tie", occurredAt: daysAgo(3) },
      ],
      followUps: [
        { id: "f-late", title: "Late", status: "open", dueAt: daysFromNow(5) },
        overdueFollowUp("f-early", 2, "Early"),
        overdueFollowUp("f-tie-b", 1, "Same title"),
        overdueFollowUp("f-tie-a", 1, "Same title"),
        overdueFollowUp("f-title-z", 1, "Zeta"),
        overdueFollowUp("f-title-a", 1, "Alpha"),
      ],
    });

    const queue = buildAttentionQueue({ groups: [group], now: NOW });
    expect(itemIds(queue)).toEqual([
      "group:g1",
      "leader_support:s-old",
      "leader_support:s-tie-a",
      "leader_support:s-tie-b",
      "leader_support:s-new",
      "follow_up:f-early",
      "follow_up:f-title-a",
      "follow_up:f-tie-a",
      "follow_up:f-tie-b",
      "follow_up:f-title-z",
      "follow_up:f-late",
    ]);
    for (const item of queue) {
      expect(item.severity).toBe("concern");
      expect(item.groupId).toBe("g1");
      expect(item.groupName).toBe("Alpha Group");
    }
  });

  it("selects only open or contacted follow-ups and open support requests", () => {
    const queue = buildAttentionQueue({
      groups: [
        groupInput("g1", "Alpha", {
          followUps: [
            { id: "f-open", title: "Open", status: "open", dueAt: daysAgo(1) },
            { id: "f-contacted", title: "Contacted", status: "contacted", dueAt: daysFromNow(2) },
            { id: "f-done", title: "Done", status: "done", dueAt: daysAgo(10) },
          ],
          leaderSupportRequests: [
            { id: "s-open", leaderName: "Leader A", occurredAt: daysAgo(1) },
            { id: "s-resolved", leaderName: "Leader B", occurredAt: daysAgo(2), status: "resolved" },
          ],
        }),
      ],
      now: NOW,
    });
    expect(itemIds(queue)).toEqual([
      "group:g1",
      "leader_support:s-open",
      "follow_up:f-open",
      "follow_up:f-contacted",
    ]);
  });

  it("picks group reasons in deterministic priority order from signals and stats", () => {
    const reasonFor = (input: TriageGroupInput) => {
      const item = buildAttentionQueue({ groups: [input], now: NOW })[0];
      return { code: item.reasonCode, params: item.reasonParams };
    };

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "crisis",
          stats: { crisisFlags: 2 },
          signals: [CRISIS_SIGNAL, SUPPORT_SIGNAL, OVERDUE_SIGNAL, LOW_TREND_SIGNAL, ATTENDANCE_SIGNAL, CONTACT_SIGNAL, CAPACITY_SIGNAL],
          followUps: [overdueFollowUp("f1", 3), overdueFollowUp("f2", 8)],
          leaderSupportRequests: [{ id: "s1", leaderName: "L", occurredAt: daysAgo(1) }],
        }),
      ),
    ).toEqual({ code: "crisis_flags", params: { count: 2 } });

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "concern",
          signals: [SUPPORT_SIGNAL, OVERDUE_SIGNAL, LOW_TREND_SIGNAL, ATTENDANCE_SIGNAL, CONTACT_SIGNAL, CAPACITY_SIGNAL],
          followUps: [overdueFollowUp("f1", 3), overdueFollowUp("f2", 8)],
          leaderSupportRequests: [
            { id: "s1", leaderName: "L", occurredAt: daysAgo(1) },
            { id: "s2", leaderName: "L", occurredAt: daysAgo(2) },
          ],
        }),
      ),
    ).toEqual({ code: "open_support", params: { count: 2 } });

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "concern",
          signals: [OVERDUE_SIGNAL, LOW_TREND_SIGNAL, ATTENDANCE_SIGNAL, CONTACT_SIGNAL, CAPACITY_SIGNAL],
          followUps: [overdueFollowUp("f1", 3), overdueFollowUp("f2", 8)],
        }),
      ),
    ).toEqual({ code: "overdue_followups", params: { count: 2, oldestDays: 8 } });

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "concern",
          signals: [LOW_TREND_SIGNAL, ATTENDANCE_SIGNAL, CONTACT_SIGNAL, CAPACITY_SIGNAL],
        }),
      ),
    ).toEqual({ code: "low_trend", params: { average: "2.0", count: 4 } });

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "watch",
          signals: [ATTENDANCE_SIGNAL, CONTACT_SIGNAL, CAPACITY_SIGNAL],
        }),
      ),
    ).toEqual({ code: "attendance_drop", params: { percent: 30 } });

    expect(
      reasonFor(
        groupInput("g", "G", {
          severity: "watch",
          signals: [CONTACT_SIGNAL, CAPACITY_SIGNAL],
        }),
      ),
    ).toEqual({ code: "contact_request", params: { count: 2 } });

    expect(
      reasonFor(groupInput("g", "G", { severity: "watch", signals: [CAPACITY_SIGNAL] })),
    ).toEqual({ code: "leader_capacity", params: { count: 2 } });

    expect(reasonFor(groupInput("g", "G"))).toEqual({ code: "steady", params: {} });
  });

  it("falls back to the overdue signal count and oldest days when no overdue follow-up is visible", () => {
    const item = buildAttentionQueue({
      groups: [
        groupInput("g", "G", {
          severity: "concern",
          signals: [OVERDUE_SIGNAL],
        }),
      ],
      now: NOW,
    })[0];
    expect({ code: item.reasonCode, params: item.reasonParams }).toEqual({
      code: "overdue_followups",
      params: { count: 2, oldestDays: 8 },
    });
  });

  it("gives follow-ups deterministic reasons for overdue, due today, due soon, contacted and invalid dates", () => {
    const queue = buildAttentionQueue({
      groups: [
        groupInput("g", "G", {
          followUps: [
            overdueFollowUp("f-overdue", 3),
            { id: "f-due-today", title: "Due today", status: "open", dueAt: new Date(Date.parse(NOW) + 2 * 3_600_000).toISOString() },
            { id: "f-due-soon", title: "Due soon", status: "open", dueAt: daysFromNow(3) },
            { id: "f-contacted", title: "Contacted", status: "contacted", dueAt: daysAgo(5) },
            { id: "f-invalid", title: "Invalid", status: "open", dueAt: "not-a-date" },
            { id: "f-overdue-same-day", title: "Same day", status: "open", dueAt: new Date(Date.parse(NOW) - 3_600_000).toISOString() },
          ],
        }),
      ],
      now: NOW,
    });
    const byId = Object.fromEntries(
      queue.flatMap((item) =>
        item.kind === "follow_up"
          ? [[item.followUp.id, { code: item.reasonCode, params: item.reasonParams }]]
          : [],
      ),
    );
    expect(byId["f-overdue"]).toEqual({ code: "follow_up_overdue", params: { days: 3 } });
    expect(byId["f-overdue-same-day"]).toEqual({ code: "follow_up_overdue", params: { days: 1 } });
    expect(byId["f-due-today"]).toEqual({ code: "follow_up_due_today", params: {} });
    expect(byId["f-due-soon"]).toEqual({ code: "follow_up_due_soon", params: { days: 3 } });
    expect(byId["f-contacted"]).toEqual({ code: "follow_up_contacted", params: {} });
    expect(byId["f-invalid"]).toEqual({ code: "follow_up_open", params: {} });
  });

  it("returns identical output for the same input and fixed now", () => {
    const groups = [
      groupInput("g1", "Alpha", {
        severity: "crisis",
        stats: { crisisFlags: 1 },
        signals: [CRISIS_SIGNAL],
        followUps: [overdueFollowUp("f1", 4)],
        leaderSupportRequests: [{ id: "s1", leaderName: "Leader", occurredAt: daysAgo(2) }],
      }),
      groupInput("g2", "Beta", { followUps: [{ id: "f2", title: "Soon", status: "open", dueAt: daysFromNow(2) }] }),
    ];
    const first = buildAttentionQueue({ groups, now: NOW });
    const second = buildAttentionQueue({ groups, now: NOW });
    expect(second).toEqual(first);
  });

  it("keeps only safe payload fields and never leaks support messages, subjects, leader ids or analysis internals", () => {
    const support = {
      id: "s-secret",
      leaderName: "Leader Demo",
      occurredAt: daysAgo(2),
      message: "SECRET SUPPORT MESSAGE",
      leaderId: "secret-leader-id",
      status: "open" as const,
    } as unknown as TriageGroupInput["leaderSupportRequests"][number];
    const follow = {
      id: "f-secret",
      title: "Call Ben",
      status: "open" as const,
      dueAt: daysAgo(1),
      subject: "PRIVATE SUBJECT",
      shareWithPastor: true,
    } as unknown as TriageGroupInput["followUps"][number];
    const analysis = {
      severity: "crisis" as const,
      stats: { ...BASE_STATS, crisisFlags: 1 },
      signals: [{ code: "crisis", level: "crisis", evidenceIds: ["SECRET-EVIDENCE-ID"] }] as Signal[],
      summary: { en: "SECRET SUMMARY", zh: "SECRET SUMMARY ZH" },
      themes: [{ tag: "grief", count: 3 }],
    } as unknown as TriageGroupInput["analysis"];

    const queue = buildAttentionQueue({
      groups: [
        {
          group: { id: "g1", name: "Alpha" },
          analysis,
          followUps: [follow],
          leaderSupportRequests: [support],
        },
      ],
      now: NOW,
    });

    const [group, supportItem, followUpItem] = queue;
    expect(group.kind).toBe("group");
    expect(Object.keys(group).sort()).toEqual([
      "groupId",
      "groupName",
      "id",
      "kind",
      "reasonCode",
      "reasonParams",
      "severity",
      "stats",
    ]);
    if (group.kind === "group") {
      expect(Object.keys(group.stats).sort()).toEqual([
        "crisisFlags",
        "openSupportRequests",
        "overdueFollowUps",
      ]);
    }

    expect(supportItem.kind).toBe("leader_support");
    expect(Object.keys(supportItem).sort()).toEqual([
      "groupId",
      "groupName",
      "id",
      "kind",
      "reasonCode",
      "reasonParams",
      "severity",
      "supportRequest",
    ]);
    if (supportItem.kind === "leader_support") {
      expect(supportItem.supportRequest).toEqual({
        id: "s-secret",
        leaderName: "Leader Demo",
        occurredAt: daysAgo(2),
      });
      expect(supportItem.reasonCode).toBe("leader_support_requested");
      expect(supportItem.reasonParams).toEqual({});
    }

    expect(followUpItem.kind).toBe("follow_up");
    expect(Object.keys(followUpItem).sort()).toEqual([
      "followUp",
      "groupId",
      "groupName",
      "id",
      "kind",
      "reasonCode",
      "reasonParams",
      "severity",
    ]);
    if (followUpItem.kind === "follow_up") {
      expect(followUpItem.followUp).toEqual({
        id: "f-secret",
        title: "Call Ben",
        status: "open",
        dueAt: daysAgo(1),
      });
    }

    const json = JSON.stringify(queue);
    for (const secret of [
      "SECRET SUPPORT MESSAGE",
      "secret-leader-id",
      "PRIVATE SUBJECT",
      "SECRET-EVIDENCE-ID",
      "SECRET SUMMARY",
      "grief",
      '"message"',
      '"subject"',
      '"leaderId"',
      '"evidenceIds"',
      '"themes"',
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it("keeps unshared follow-ups and redacted member details out when built from visibleTimeline", () => {
    const viewer: CareViewer = { role: "pastor", userId: "user-pastor", groupId: "group-demo" };
    const evidence: Evidence[] = [
      checkin("anon-crisis", 1, {
        crisis: true,
        wantsContact: true,
        note: "SECRET NOTE TEXT",
        themes: { grief: 3 },
      }),
      prayer("prayer-crisis", 1, {
        crisis: true,
        body: "SECRET PRAYER BODY",
        themes: { doubt: 2 },
      }),
      prayer("prayer-unshared", 1, { body: "UNSHARED PRAYER BODY" }),
      {
        ...followUp("f-unshared", 1, { dueDaysAgo: 3, shareWithPastor: false }),
        title: "UNSHARED FOLLOW-UP TITLE",
      },
      { ...followUp("f-shared", 1, { dueDaysAgo: 3, shareWithPastor: true }), title: "Shared follow-up" },
      { ...supportRequest("s-open", 1, "open"), leaderName: "Leader Demo", message: "SECRET SUPPORT BODY" },
    ];
    const projected = visibleTimeline(viewer, evidence);
    const followUps = projected.flatMap((p) =>
      p.evidence.kind === "follow_up"
        ? [{ id: p.evidence.id, title: p.evidence.title, status: p.evidence.status, dueAt: p.evidence.dueAt }]
        : [],
    );
    const leaderSupportRequests = projected.flatMap((p) =>
      p.evidence.kind === "support_request"
        ? [{ id: p.evidence.id, leaderName: p.evidence.leaderName, occurredAt: p.evidence.occurredAt }]
        : [],
    );
    const analysis = analyzeCare(evidence, { now: NOW, scope: "pastor" });

    const queue = buildAttentionQueue({
      groups: [
        {
          group: { id: "group-demo", name: "Demo Group" },
          analysis,
          followUps,
          leaderSupportRequests,
        },
      ],
      now: NOW,
    });

    expect(queue.filter((item) => item.kind === "follow_up").map((item) => item.id)).toEqual([
      "follow_up:f-shared",
    ]);
    expect({ code: queue[0].reasonCode, params: queue[0].reasonParams }).toEqual({
      code: "crisis_flags",
      params: { count: 2 },
    });
    expect(queue.filter((item) => item.kind === "leader_support")).toHaveLength(1);

    const json = JSON.stringify(queue);
    for (const secret of [
      "SECRET NOTE TEXT",
      "SECRET PRAYER BODY",
      "UNSHARED PRAYER BODY",
      "UNSHARED FOLLOW-UP TITLE",
      "SECRET SUPPORT BODY",
      "grief",
      "doubt",
      "displayName",
      "evidenceIds",
      "f-unshared",
    ]) {
      expect(json).not.toContain(secret);
    }
  });
});
