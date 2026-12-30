import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import en from "../../../../messages/en.json";
import zh from "../../../../messages/zh-Hant.json";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser, Repo } from "../../data/types";
import { buildWeeklyDigest, formatWeeklyDigestText, type WeeklyDigestTextLabels } from "../digest";
import { visibleTimeline } from "../privacy";
import { getLeaderGroupSnapshots } from "../service";
import type { CareAnalysis, Evidence, FollowUpEvidence, Signal } from "../types";
import {
  NOW,
  careNote,
  checkin,
  daysAgo,
  followUp,
  prayer,
  supportRequest,
} from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-digest-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const GROUP_ID = "group-demo";
const WEEK_START = "2026-12-13T16:00:00.000Z";
const WEEK_END = "2026-12-20T16:00:00.000Z";
const viewer = { role: "leader" as const, userId: "user-leader", groupId: GROUP_ID };

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

function analysisOf(signals: Signal[] = [], overrides: Partial<CareAnalysis> = {}): CareAnalysis {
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
      watchPrayers: 0,
      concernPrayers: 0,
      crisisPrayers: 0,
    },
    suppressed: false,
    summary: { en: "Summary.", zh: "摘要。" },
    ...overrides,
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
    case "prayer_watch":
      return { code, level: "watch", evidenceIds, count: evidenceIds.length };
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

function projected(evidence: Evidence[]) {
  return visibleTimeline(viewer, evidence);
}

function followUpDue(
  id: string,
  dueAt: string,
  extra: Partial<Pick<FollowUpEvidence, "title" | "status" | "groupId" | "subject" | "shareWithPastor">> = {},
): FollowUpEvidence {
  return {
    ...followUp(id, 1),
    dueAt,
    ...extra,
  };
}

describe("buildWeeklyDigest", () => {
  it("uses the Hong Kong Monday-to-Monday week window", () => {
    const sundayNight = buildWeeklyDigest(GROUP_ID, [], analysisOf(), "2026-12-20T15:59:59.000Z");
    expect(sundayNight.weekStart).toBe(WEEK_START);
    expect(sundayNight.weekEnd).toBe(WEEK_END);

    const mondayMorning = buildWeeklyDigest(GROUP_ID, [], analysisOf(), "2026-12-20T16:00:00.000Z");
    expect(mondayMorning.weekStart).toBe("2026-12-20T16:00:00.000Z");
    expect(mondayMorning.weekEnd).toBe("2026-12-27T16:00:00.000Z");
  });

  it("includes open and contacted follow-ups due by the inclusive week end and excludes the rest", () => {
    const evidence = [
      followUpDue("f-exact", WEEK_END),
      followUpDue("f-overdue", daysAgo(2), { status: "contacted" }),
      followUpDue("f-after", "2026-12-20T16:00:00.001Z"),
      followUpDue("f-done", daysAgo(1), { status: "done" }),
      followUpDue("f-invalid", "not-a-date"),
      followUpDue("f-missing", ""),
      followUpDue("f-other-group", WEEK_END, { groupId: "group-other" }),
    ];

    const digest = buildWeeklyDigest(GROUP_ID, projected(evidence), analysisOf(), NOW);

    expect(digest.items).toEqual([
      {
        kind: "follow_up",
        id: "f-overdue",
        title: "Check in with Ben",
        status: "contacted",
        dueAt: daysAgo(2),
        outreachConfirmedAt: null,
      },
      {
        kind: "follow_up",
        id: "f-exact",
        title: "Check in with Ben",
        status: "open",
        dueAt: WEEK_END,
        outreachConfirmedAt: null,
      },
    ]);
  });

  it("includes only open support requests and keeps blank bodies for the UI fallback", () => {
    const evidence = [
      { ...supportRequest("s-open", 2), message: "  Please check in  " },
      { ...supportRequest("s-blank", 1), message: "   " },
      supportRequest("s-resolved", 1, "resolved"),
      { ...supportRequest("s-other", 1), groupId: "group-other" },
    ];

    const digest = buildWeeklyDigest(GROUP_ID, projected(evidence), analysisOf(), NOW);

    expect(digest.items).toEqual([
      { kind: "support_request", id: "s-open", body: "Please check in", occurredAt: daysAgo(2) },
      { kind: "support_request", id: "s-blank", body: "", occurredAt: daysAgo(1) },
    ]);
  });

  it("orders follow-ups and support requests deterministically before signals", () => {
    const sameDue = "2026-12-18T08:00:00.000Z";
    const sameOccurred = "2026-12-17T08:00:00.000Z";
    const evidence = [
      followUpDue("f-z", sameDue, { title: "Alpha" }),
      followUpDue("f-a", sameDue, { title: "Alpha" }),
      followUpDue("f-b", sameDue, { title: "Beta" }),
      followUpDue("f-first", "2026-12-17T08:00:00.000Z", { title: "Later alphabetically" }),
      { ...supportRequest("s-b", 1), occurredAt: sameOccurred },
      { ...supportRequest("s-a", 1), occurredAt: sameOccurred },
      { ...supportRequest("s-first", 1), occurredAt: "2026-12-16T08:00:00.000Z" },
    ];
    const signals = analysisOf([signal("crisis", "crisis")]);

    const digest = buildWeeklyDigest(GROUP_ID, projected(evidence), signals, NOW);

    expect(digest.items.map((item) => (item.kind === "signal" ? `signal:${item.code}` : item.id))).toEqual([
      "f-first",
      "f-a",
      "f-z",
      "f-b",
      "s-first",
      "s-a",
      "s-b",
      "signal:crisis",
    ]);
  });

  it("orders signals by severity then engine order and keeps the first duplicate code", () => {
    const signals = analysisOf([
      signal("leader_capacity", "watch"),
      signal("attendance_drop", "watch", ["first"]),
      signal("contact_request", "watch"),
      signal("low_trend", "concern"),
      signal("support_request", "concern"),
      signal("attendance_drop", "concern", ["duplicate"]),
      signal("overdue_follow_ups", "watch"),
      signal("crisis", "crisis"),
    ]);

    const digest = buildWeeklyDigest(GROUP_ID, [], signals, NOW);
    const signalItems = digest.items.filter((item) => item.kind === "signal");

    expect(signalItems).toEqual([
      { kind: "signal", code: "crisis", level: "crisis" },
      { kind: "signal", code: "support_request", level: "concern" },
      { kind: "signal", code: "low_trend", level: "concern" },
      { kind: "signal", code: "contact_request", level: "watch" },
      { kind: "signal", code: "leader_capacity", level: "watch" },
      { kind: "signal", code: "attendance_drop", level: "watch" },
      { kind: "signal", code: "overdue_follow_ups", level: "watch" },
    ]);
  });

  it("suppresses overdue_follow_ups only when a listed follow-up is overdue", () => {
    const withOverdue = buildWeeklyDigest(
      GROUP_ID,
      projected([followUpDue("f-overdue", daysAgo(1))]),
      analysisOf([signal("overdue_follow_ups", "watch")]),
      NOW,
    );
    expect(withOverdue.items.some((item) => item.kind === "follow_up" && item.id === "f-overdue")).toBe(true);
    expect(withOverdue.items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(false);

    const withDueNow = buildWeeklyDigest(
      GROUP_ID,
      projected([followUpDue("f-due-now", NOW)]),
      analysisOf([signal("overdue_follow_ups", "watch")]),
      NOW,
    );
    expect(withDueNow.items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(true);

    const overdueDone = buildWeeklyDigest(
      GROUP_ID,
      projected([followUpDue("f-done", daysAgo(1), { status: "done" })]),
      analysisOf([signal("overdue_follow_ups", "watch")]),
      NOW,
    );
    expect(overdueDone.items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(true);

    const overdueAfterWeekEnd = buildWeeklyDigest(
      GROUP_ID,
      projected([followUpDue("f-after", "2026-12-20T16:00:00.001Z")]),
      analysisOf([signal("overdue_follow_ups", "watch")]),
      NOW,
    );
    expect(overdueAfterWeekEnd.items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(
      true,
    );
  });

  it("does not mutate analysis severity or signals when suppressing a signal row", () => {
    const analysis = analysisOf([signal("overdue_follow_ups", "concern"), signal("crisis", "crisis")], {
      severity: "crisis",
    });
    const before = JSON.stringify(analysis);

    const digest = buildWeeklyDigest(
      GROUP_ID,
      projected([followUpDue("f-overdue", daysAgo(1))]),
      analysis,
      NOW,
    );

    expect(JSON.stringify(analysis)).toBe(before);
    expect(digest.items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(false);
    expect(digest.items.some((item) => item.kind === "signal" && item.code === "crisis")).toBe(true);
  });

  it("returns an empty item list when nothing qualifies", () => {
    const digest = buildWeeklyDigest(GROUP_ID, [], analysisOf(), NOW);
    expect(digest).toEqual({ weekStart: WEEK_START, weekEnd: WEEK_END, items: [] });
  });

  it("returns only safe fields and never redacted names, notes, prayers, themes or follow-up subjects", () => {
    const evidence: Evidence[] = [
      followUpDue("f-safe", "2026-12-18T08:00:00.000Z", {
        title: "Check in about study",
        subject: "Secret Subject",
        shareWithPastor: false,
      }),
      { ...supportRequest("s-safe", 1), message: "Need prayer support" },
      checkin("c-secret", 1, {
        author: { role: "member", displayName: "Secret Name", shareWithLeader: true, shareWithPastor: true },
        note: "private checkin note",
        themes: { secretTheme: 2 },
      }),
      prayer("p-secret", 1, {
        body: "private prayer body",
        author: { role: "member", displayName: "Secret Name" },
        themes: { secretTheme: 1 },
      }),
      careNote("n-secret", 1, {
        body: "private care note",
        subject: "Secret Subject",
        shareWithPastor: true,
      }),
    ];
    const analysis = analysisOf(
      [signal("crisis", "crisis", ["c-secret"])],
      { severity: "crisis", summary: { en: "Secret summary", zh: "秘密摘要" } },
    );

    const digest = buildWeeklyDigest(GROUP_ID, projected(evidence), analysis, NOW);
    const serialized = JSON.stringify(digest);

    for (const secret of [
      "Secret Name",
      "private checkin note",
      "private prayer body",
      "private care note",
      "Secret Subject",
      "secretTheme",
      "Secret summary",
      "秘密摘要",
    ]) {
      expect(serialized).not.toContain(secret);
    }

    const followUpItem = digest.items.find((item) => item.kind === "follow_up");
    const supportItem = digest.items.find((item) => item.kind === "support_request");
    const signalItem = digest.items.find((item) => item.kind === "signal");
    expect(Object.keys(followUpItem ?? {}).sort()).toEqual(["dueAt", "id", "kind", "outreachConfirmedAt", "status", "title"]);
    expect(Object.keys(supportItem ?? {}).sort()).toEqual(["body", "id", "kind", "occurredAt"]);
    expect(Object.keys(signalItem ?? {}).sort()).toEqual(["code", "kind", "level"]);
    expect(supportItem).toEqual({
      kind: "support_request",
      id: "s-safe",
      body: "Need prayer support",
      occurredAt: daysAgo(1),
    });
  });
});

describe("formatWeeklyDigestText", () => {
  const formatDate = (iso: string) => iso.slice(0, 10);
  const signalLabels: Record<Signal["code"], string> = {
    crisis: "Safety concern",
    support_request: "Leader support request",
    prayer_concern: "Prayer raised a concern",
    contact_request: "Member asked for contact",
    prayer_watch: "Prayer to watch",
    low_trend: "Low or declining check-ins",
    leader_capacity: "Leader capacity low",
    attendance_drop: "Attendance dropped",
    overdue_follow_ups: "Overdue follow-ups",
  };
  const labels: WeeklyDigestTextLabels = {
    summaryTitle: "Leading Well weekly care summary",
    range: (start, end) => `${start} to ${end}`,
    empty: "No actions this week.",
    due: (date) => `Due ${date}`,
    status: { open: "Open", contacted: "Contacted" },
    categories: { follow_up: "Follow-up", support_request: "Support request" },
    signal: (code) => signalLabels[code],
  };
  const formatGroupLink = (groupId: string) => `https://leading-well.test/leader/care/${groupId}`;

  it("formats every group in order with the week range, actions and empty state", () => {
    const groups = [
      {
        groupId: GROUP_ID,
        groupName: "Tuesday Night Care Group",
        digest: {
          weekStart: "2026-12-13T16:00:00.000Z",
          weekEnd: "2026-12-20T16:00:00.000Z",
          items: [
            {
              kind: "follow_up" as const,
              id: "f1",
              title: "Check in with Ben",
              status: "contacted" as const,
              dueAt: "2026-12-18T08:00:00.000Z",
              outreachConfirmedAt: null,
            },
            {
              kind: "support_request" as const,
              id: "s1",
              body: "Need prayer support",
              occurredAt: "2026-12-16T12:00:00.000Z",
            },
            { kind: "support_request" as const, id: "s2", body: "", occurredAt: "2026-12-17T12:00:00.000Z" },
            { kind: "signal" as const, code: "crisis" as const, level: "crisis" as const },
          ],
        },
      },
      {
        groupId: "group-friday",
        groupName: "Friday Women's Group",
        digest: { weekStart: "2026-12-13T16:00:00.000Z", weekEnd: "2026-12-20T16:00:00.000Z", items: [] },
      },
    ];

    expect(formatWeeklyDigestText(groups, formatDate, labels, formatGroupLink)).toBe(
      [
        "Leading Well weekly care summary",
        "2026-12-13 to 2026-12-20",
        "",
        "Tuesday Night Care Group",
        `- Follow-up (Contacted, Due 2026-12-18): ${formatGroupLink(GROUP_ID)}`,
        `- Support request (2026-12-16): ${formatGroupLink(GROUP_ID)}`,
        `- Support request (2026-12-17): ${formatGroupLink(GROUP_ID)}`,
        "- Safety concern",
        "",
        "Friday Women's Group",
        "No actions this week.",
      ].join("\n"),
    );
  });

  it("returns an empty string when there are no groups", () => {
    expect(formatWeeklyDigestText([], formatDate, labels, formatGroupLink)).toBe("");
  });

  it("keeps hidden and redacted details out of the copied text", () => {
    const evidence: Evidence[] = [
      followUpDue("f-safe", "2026-12-18T08:00:00.000Z", {
        title: "Check in about study",
        subject: "Secret Subject",
        shareWithPastor: false,
      }),
      { ...supportRequest("s-safe", 1), message: "Need prayer support" },
      checkin("c-secret", 1, {
        author: { role: "member", displayName: "Secret Name", shareWithLeader: true, shareWithPastor: true },
        note: "private checkin note",
        themes: { secretTheme: 2 },
      }),
      prayer("p-secret", 1, {
        body: "private prayer body",
        author: { role: "member", displayName: "Secret Name" },
        themes: { secretTheme: 1 },
      }),
      careNote("n-secret", 1, {
        body: "private care note",
        subject: "Secret Subject",
        shareWithPastor: true,
      }),
    ];
    const analysis = analysisOf([signal("crisis", "crisis", ["c-secret"])], {
      severity: "crisis",
      summary: { en: "Secret summary", zh: "秘密摘要" },
    });
    const digest = buildWeeklyDigest(GROUP_ID, projected(evidence), analysis, NOW);
    const text = formatWeeklyDigestText(
      [{ groupId: GROUP_ID, groupName: "Tuesday Night Care Group", digest }],
      formatDate,
      labels,
      formatGroupLink,
    );

    for (const secret of [
      "Secret Name",
      "private checkin note",
      "private prayer body",
      "private care note",
      "Secret Subject",
      "secretTheme",
      "Secret summary",
      "秘密摘要",
      "Check in about study",
      "Need prayer support",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain(`- Follow-up (Open, Due 2026-12-18): ${formatGroupLink(GROUP_ID)}`);
    expect(text).toContain(`- Support request (`);
    expect(text).toContain(`: ${formatGroupLink(GROUP_ID)}`);
    expect(text).toContain("- Safety concern");
  });

  it("omits follow-up titles, support bodies, and item evidence IDs from copied lines", () => {
    const groupId = "group-leak-check";
    const digest = {
      weekStart: WEEK_START,
      weekEnd: WEEK_END,
      items: [
        {
          kind: "follow_up" as const,
          id: "follow-up-secret-id-1",
          title: "Call Mrs. Cheung re loan",
          status: "open" as const,
          dueAt: "2026-12-18T08:00:00.000Z",
          outreachConfirmedAt: null,
        },
        {
          kind: "support_request" as const,
          id: "support-secret-id-1",
          body: "Dad in ICU phone 91234567",
          occurredAt: "2026-12-16T12:00:00.000Z",
        },
      ],
    };
    const text = formatWeeklyDigestText(
      [{ groupId, groupName: "Tuesday Night Care Group", digest }],
      formatDate,
      labels,
      formatGroupLink,
    );

    for (const secret of [
      "Mrs. Cheung",
      "Cheung",
      "Call Mrs. Cheung re loan",
      "Dad in ICU",
      "91234567",
      "follow-up-secret-id-1",
      "support-secret-id-1",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain(labels.categories.follow_up);
    expect(text).toContain(labels.categories.support_request);
    expect(text).toContain(labels.status.open);
    expect(text).toContain(labels.due(formatDate("2026-12-18T08:00:00.000Z")));
    expect(text).toContain(`/leader/care/${groupId}`);
    expect(text).toContain(
      `- ${labels.categories.follow_up} (${labels.status.open}, ${labels.due("2026-12-18")}): ${formatGroupLink(groupId)}`,
    );
  });

  it("formats copied lines with Traditional Chinese catalog labels in input group and item order", () => {
    const zhFormatDate = (() => {
      const dtf = new Intl.DateTimeFormat("zh-Hant", { timeZone: "Asia/Hong_Kong", dateStyle: "medium" });
      return (iso: string) => dtf.format(new Date(iso));
    })();
    const zhLabels: WeeklyDigestTextLabels = {
      summaryTitle: zh.leader.weeklySummaryTitle,
      range: (start, end) => zh.leader.weeklyRange.replace("{start}", start).replace("{end}", end),
      empty: zh.leader.weeklyEmpty,
      due: (date) => zh.leader.weeklyDue.replace("{date}", date),
      status: { open: zh.leaderHub.open, contacted: zh.leaderHub.contacted },
      categories: { follow_up: zh.care.kinds.follow_up, support_request: zh.care.kinds.support_request },
      signal: (code) => zh.care.signals[code],
    };
    const groups = [
      {
        groupId: "group-zh-zeta",
        groupName: "Zeta Fellowship Group",
        digest: {
          weekStart: WEEK_START,
          weekEnd: WEEK_END,
          items: [
            { kind: "signal" as const, code: "low_trend" as const, level: "watch" as const },
            {
              kind: "follow_up" as const,
              id: "zh-secret-id-9",
              title: "Call Cheung 91234567",
              status: "contacted" as const,
              dueAt: "2026-12-19T08:00:00.000Z",
              outreachConfirmedAt: null,
            },
            {
              kind: "support_request" as const,
              id: "zh-support-9",
              body: "Dad in ICU 91234567",
              occurredAt: "2026-12-16T12:00:00.000Z",
            },
          ],
        },
      },
      {
        groupId: "group-zh-alpha",
        groupName: "Alpha Fellowship Group",
        digest: { weekStart: WEEK_START, weekEnd: WEEK_END, items: [] },
      },
    ];

    expect(zh.leader.weeklySummaryTitle).not.toBe(en.leader.weeklySummaryTitle);
    expect(zh.care.kinds.follow_up).not.toBe(en.care.kinds.follow_up);
    expect(zh.care.kinds.support_request).not.toBe(en.care.kinds.support_request);

    const text = formatWeeklyDigestText(groups, zhFormatDate, zhLabels, formatGroupLink);
    const firstRange = zhLabels.range(
      zhFormatDate(WEEK_START),
      zhFormatDate(new Date(Date.parse(WEEK_END) - 1).toISOString()),
    );

    expect(text).toContain(zh.leader.weeklySummaryTitle);
    expect(text).toContain(firstRange);
    expect(text).toContain("至");
    expect(text).toContain(zh.care.kinds.follow_up);
    expect(text).toContain(zh.care.kinds.support_request);
    expect(text).toContain(zh.leaderHub.contacted);
    expect(text).toContain(zh.care.signals.low_trend);
    expect(text).toContain(zh.leader.weeklyEmpty);
    expect(text).toContain(formatGroupLink("group-zh-zeta"));
    expect(text).not.toContain(en.care.kinds.follow_up);

    const summaryIdx = text.indexOf(zh.leader.weeklySummaryTitle);
    const rangeIdx = text.indexOf(firstRange);
    const zetaIdx = text.indexOf("Zeta Fellowship Group");
    const alphaIdx = text.indexOf("Alpha Fellowship Group");
    expect(summaryIdx).toBeGreaterThanOrEqual(0);
    expect(rangeIdx).toBeGreaterThan(summaryIdx);
    expect(zetaIdx).toBeGreaterThan(rangeIdx);
    expect(alphaIdx).toBeGreaterThan(zetaIdx);

    const lowTrendIdx = text.indexOf(zh.care.signals.low_trend);
    const followUpIdx = text.indexOf(zh.care.kinds.follow_up);
    const supportIdx = text.indexOf(zh.care.kinds.support_request);
    expect(lowTrendIdx).toBeGreaterThan(zetaIdx);
    expect(followUpIdx).toBeGreaterThan(lowTrendIdx);
    expect(supportIdx).toBeGreaterThan(followUpIdx);
    expect(text.indexOf(zh.leader.weeklyEmpty)).toBeGreaterThan(alphaIdx);

    for (const secret of ["Cheung", "Dad in ICU", "91234567", "zh-secret-id-9", "zh-support-9"]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("getLeaderGroupSnapshots", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  it("returns a privacy-projected digest with seeded active items and no done or other-leader data", async () => {
    const snapshots = await getLeaderGroupSnapshots(leader, demo);
    expect(snapshots).toHaveLength(1);
    const snapshot = snapshots[0];
    expect(snapshot.groupId).toBe(GROUP_ID);

    const stored = await demo.listGroupEvidence(GROUP_ID);
    const seededFollowUp = stored.find(
      (evidence): evidence is FollowUpEvidence => evidence.kind === "follow_up" && evidence.id === "ev-followup-1",
    );
    expect(seededFollowUp).toBeDefined();
    if (!seededFollowUp) return;

    const items = snapshot.digest.items;
    expect(items.find((item) => item.kind === "follow_up" && item.id === "ev-followup-1")).toEqual({
      kind: "follow_up",
      id: "ev-followup-1",
      title: seededFollowUp.title,
      status: "open",
      dueAt: seededFollowUp.dueAt,
      outreachConfirmedAt: null,
    });
    expect(items.some((item) => item.kind === "follow_up" && item.id === "ev-followup-2")).toBe(false);
    expect(items.some((item) => item.kind === "follow_up" && item.id === "ev-followup-g2-1")).toBe(false);
    expect(items.some((item) => item.kind === "support_request" && item.id === "ev-support-1")).toBe(true);
    expect(items.some((item) => item.kind === "signal" && item.code === "crisis")).toBe(true);
    expect(items.some((item) => item.kind === "signal" && item.code === "overdue_follow_ups")).toBe(false);

    const serialized = JSON.stringify(snapshot.digest);
    expect(serialized).not.toContain("Ka Yan");
    expect(serialized).not.toContain("Some days I feel hopeless");
    expect(serialized).not.toContain("Hospital visit follow-up");
    expect(serialized).not.toContain("private");
  });

  it("returns no snapshots and no digest when care is unavailable", async () => {
    const withoutCare = { care: undefined } as unknown as Repo;
    expect(await getLeaderGroupSnapshots(leader, withoutCare)).toEqual([]);
  });
});
