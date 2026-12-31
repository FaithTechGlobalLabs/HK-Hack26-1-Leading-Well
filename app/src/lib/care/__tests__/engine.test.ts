import { describe, expect, it } from "vitest";
import { PRAYER_SEVERITY_DAYS, SIGNAL_ORDER, analyzeCare, weeklyPulse } from "../engine";
import type { Evidence } from "../types";
import {
  NOW,
  answers,
  attendance,
  checkin,
  followUp,
  leaderCheckin,
  prayer,
  supportRequest,
} from "./fixtures";

const opts = (scope: "leader" | "pastor" = "pastor") => ({ now: NOW, scope });

describe("care early-warning engine", () => {
  it("returns steady and ok for empty evidence", () => {
    const a = analyzeCare([], opts());
    expect(a.severity).toBe("ok");
    expect(a.signals).toEqual([]);
    expect(a.suggestions).toEqual(["steady"]);
    expect(a.suppressed).toBe(false);
    expect(a.stats.avgComposite).toBeNull();
    expect(a.summary.en).not.toBe("");
    expect(a.summary.zh).not.toBe("");
  });

  it("flags a recent crisis first and ignores crisis older than 14 days", () => {
    const recent = analyzeCare([checkin("c1", 1, { crisis: true }), prayer("p1", 12, { crisis: true })], opts());
    expect(recent.severity).toBe("crisis");
    expect(recent.signals[0].code).toBe("crisis");
    expect(recent.signals[0].evidenceIds.sort()).toEqual(["c1", "p1"]);
    expect(recent.stats.crisisFlags).toBe(2);

    const old = analyzeCare([checkin("c-old", 20, { crisis: true })], opts());
    expect(old.severity).toBe("ok");
    expect(old.signals.some((s) => s.code === "crisis")).toBe(false);
  });

  it("flags low trend with a declining average and requires 3 recent check-ins", () => {
    const prior = [4.5, 4.5, 4.0].map((v, i) => checkin(`p${i}`, 20 + i, { answers: answers(v, v, v, v) }));
    const recent = [2, 2, 2].map((v, i) => checkin(`r${i}`, 2 + i, { answers: answers(v, v, v, v) }));
    const a = analyzeCare([...prior, ...recent], opts());
    const trend = a.signals.find((s) => s.code === "low_trend");
    expect(trend).toBeDefined();
    if (trend && trend.code === "low_trend") {
      expect(trend.level).toBe("concern");
      expect(trend.recentAvg).toBe(2);
      expect(trend.priorAvg).toBeCloseTo(4.33, 1);
      expect(trend.recentCount).toBe(3);
      expect(trend.lowRatio).toBe(1);
    }
    expect(a.severity).toBe("concern");
    expect(a.suppressed).toBe(false);
    expect(a.stats.avgComposite).not.toBeNull();

    const twoRecent = analyzeCare([...prior, ...recent.slice(0, 2)], opts());
    expect(twoRecent.signals.some((s) => s.code === "low_trend")).toBe(false);
    expect(twoRecent.suppressed).toBe(true);
    expect(twoRecent.stats.avgComposite).toBeNull();
  });

  it("flags low trend when at least half of recent check-ins are low", () => {
    const a = analyzeCare(
      [checkin("a", 1, { answers: answers(2, 2, 2, 2) }), checkin("b", 2, { answers: answers(1, 2, 2, 3) }), checkin("c", 3)],
      opts(),
    );
    const trend = a.signals.find((s) => s.code === "low_trend");
    expect(trend).toBeDefined();
    if (trend && trend.code === "low_trend") {
      expect(trend.lowRatio).toBeCloseTo(2 / 3);
      expect(trend.priorAvg).toBeNull();
    }
  });

  it("surfaces open support requests and ignores resolved ones", () => {
    const open = analyzeCare([supportRequest("s1", 1, "open")], opts());
    expect(open.severity).toBe("concern");
    expect(open.signals[0].code).toBe("support_request");
    expect(open.suggestions).toContain("support_leader");

    const resolved = analyzeCare([supportRequest("s2", 1, "resolved")], opts());
    expect(resolved.severity).toBe("ok");
  });

  it("flags contact requests as watch", () => {
    const a = analyzeCare([checkin("c1", 1, { wantsContact: true })], opts());
    expect(a.severity).toBe("watch");
    expect(a.signals[0].code).toBe("contact_request");
    expect(a.suggestions).toContain("member_contact");
  });

  it("reports leader capacity only in leader scope", () => {
    const evidence = [
      leaderCheckin("l1", 10, "user-leader", { answers: answers(4, 4, 4, 4, 2) }),
      leaderCheckin("l2", 3, "user-leader", { answers: answers(4, 4, 4, 4, 2) }),
    ];
    const leader = analyzeCare(evidence, opts("leader"));
    expect(leader.signals.map((s) => s.code)).toContain("leader_capacity");
    expect(leader.severity).toBe("watch");
    const pastor = analyzeCare(evidence, opts("pastor"));
    expect(pastor.signals.some((s) => s.code === "leader_capacity")).toBe(false);
    expect(pastor.severity).toBe("ok");
  });

  it("detects an attendance drop of 25-40% as watch and ignores small prior cohorts", () => {
    const rows: Evidence[] = [
      attendance("a1", 25, { attended: 14, invited: 20 }),
      attendance("a2", 18, { attended: 13, invited: 20 }),
      attendance("a3", 11, { attended: 9, invited: 20 }),
      attendance("a4", 4, { attended: 8, invited: 20 }),
    ];
    const a = analyzeCare(rows, opts());
    const drop = a.signals.find((s) => s.code === "attendance_drop");
    expect(drop).toBeDefined();
    if (drop && drop.code === "attendance_drop") {
      expect(drop.level).toBe("watch");
      expect(drop.eventKind).toBe("service");
      expect(drop.dropPct).toBeCloseTo(0.37, 2);
    }

    const small: Evidence[] = [
      attendance("b1", 25, { attended: 3, invited: null }),
      attendance("b2", 18, { attended: 3, invited: null }),
      attendance("b3", 11, { attended: 1, invited: null }),
      attendance("b4", 4, { attended: 1, invited: null }),
    ];
    expect(analyzeCare(small, opts()).signals.some((s) => s.code === "attendance_drop")).toBe(false);
  });

  it("flags overdue follow-ups by age and count, ignoring done items", () => {
    expect(analyzeCare([followUp("f1", 9, { dueDaysAgo: 8 })], opts()).severity).toBe("watch");
    expect(analyzeCare([followUp("f1", 9, { dueDaysAgo: 15 })], opts()).severity).toBe("concern");
    const two = analyzeCare(
      [followUp("f1", 9, { dueDaysAgo: 3 }), followUp("f2", 9, { dueDaysAgo: 4 })],
      opts(),
    );
    expect(two.signals.some((s) => s.code === "overdue_follow_ups" && s.level === "concern")).toBe(true);
    expect(analyzeCare([followUp("f3", 20, { dueDaysAgo: 20, status: "done" })], opts()).severity).toBe("ok");
  });

  it("treats contacted follow-ups as not done for overdue signals and stats", () => {
    const future = analyzeCare([followUp("fc-future", 9, { dueDaysAgo: -2, status: "contacted" })], opts());
    expect(future.severity).toBe("ok");
    expect(future.signals.some((s) => s.code === "overdue_follow_ups")).toBe(false);

    expect(analyzeCare([followUp("fc-watch", 9, { dueDaysAgo: 8, status: "contacted" })], opts()).severity).toBe("watch");
    expect(analyzeCare([followUp("fc-concern", 9, { dueDaysAgo: 15, status: "contacted" })], opts()).severity).toBe(
      "concern",
    );

    const two = analyzeCare(
      [
        followUp("fc-1", 9, { dueDaysAgo: 3, status: "contacted" }),
        followUp("fc-2", 9, { dueDaysAgo: 4, status: "contacted" }),
      ],
      opts(),
    );
    const signal = two.signals.find((s) => s.code === "overdue_follow_ups");
    expect(signal).toMatchObject({ level: "concern", count: 2 });

    const mixed = analyzeCare(
      [followUp("f-open", 9), followUp("f-contacted", 9, { status: "contacted" }), followUp("f-done", 9, { status: "done" })],
      opts(),
    );
    expect(mixed.stats.openFollowUps).toBe(2);

    const overdueContacted = analyzeCare([followUp("fc-overdue", 9, { dueDaysAgo: 8, status: "contacted" })], opts());
    expect(overdueContacted.stats.overdueFollowUps).toBe(1);
  });

  it("aggregates themes only when they repeat", () => {
    const a = analyzeCare(
      [
        checkin("c1", 1, { themes: { anxiety: 1, rest: 1 } }),
        checkin("c2", 2, { themes: { anxiety: 1 } }),
        prayer("p1", 2, { themes: { rest: 1 } }),
      ],
      opts(),
    );
    expect(a.themes).toEqual([
      { tag: "anxiety", count: 2 },
      { tag: "rest", count: 2 },
    ]);
  });

  it("maps suggestions and summaries without leaking raw notes", () => {
    const evidence = [
      checkin("c1", 1, { answers: answers(2, 2, 2, 2), note: "PRIVATE RAW NOTE" }),
      checkin("c2", 2, { answers: answers(2, 2, 2, 2) }),
      checkin("c3", 3, { answers: answers(2, 2, 2, 2) }),
      attendance("a1", 25, { attended: 14, invited: 20 }),
      attendance("a2", 18, { attended: 13, invited: 20 }),
      attendance("a3", 11, { attended: 9, invited: 20 }),
      attendance("a4", 4, { attended: 8, invited: 20 }),
      followUp("f1", 9, { dueDaysAgo: 8 }),
    ];
    const a = analyzeCare(evidence, opts());
    expect(a.suggestions).toEqual(
      expect.arrayContaining(["open_with_checkin", "consider_session", "reach_absent", "close_followups"]),
    );
    expect(a.summary.en).not.toContain("PRIVATE RAW NOTE");
    expect(a.summary.zh).not.toContain("PRIVATE RAW NOTE");
    expect(analyzeCare(evidence, opts())).toEqual(a);
  });

  it("builds weekly pulse buckets with suppression under 3 check-ins", () => {
    const weeks = weeklyPulse(
      [checkin("c1", 1), checkin("c2", 2), checkin("c3", 3), checkin("c4", 10)],
      { now: NOW },
    );
    expect(weeks).toHaveLength(4);
    expect(weeks[3].count).toBe(3);
    expect(weeks[3].avg).toBeCloseTo(4);
    expect(weeks[2].count).toBe(1);
    expect(weeks[2].avg).toBeNull();
  });

  it("emits one concern-level prayer_concern signal for recent concern prayers with member_contact", () => {
    const concern = analyzeCare(
      [
        prayer("p-concern", 1, { severity: "concern" }),
        prayer("p-concern-2", PRAYER_SEVERITY_DAYS - 1, { severity: "concern" }),
      ],
      opts(),
    );
    const signals = concern.signals.filter((s) => s.code === "prayer_concern");
    expect(signals).toEqual([
      { code: "prayer_concern", level: "concern", count: 2, evidenceIds: ["p-concern", "p-concern-2"] },
    ]);
    expect(concern.severity).toBe("concern");
    expect(concern.suggestions).toContain("member_contact");
    expect(concern.summary.en.length).toBeGreaterThan(0);
  });

  it("never emits prayer_watch and leaves watch-only prayers at ok severity", () => {
    const watch = analyzeCare(
      [prayer("p-watch", 1, { severity: "watch" }), prayer("p-watch-2", 2, { severity: "watch" })],
      opts(),
    );
    expect(watch.severity).toBe("ok");
    expect(watch.signals).toEqual([]);
    expect(watch.signals.some((s) => s.code === ("prayer_watch" as never))).toBe(false);
    expect(watch.suggestions).not.toContain("member_contact");
  });

  it("uses a 14-day window for prayer_concern and excludes crisis prayers from it", () => {
    const old = analyzeCare(
      [prayer("p-old-c", PRAYER_SEVERITY_DAYS + 1, { severity: "concern" })],
      opts(),
    );
    expect(old.signals.some((s) => s.code === "prayer_concern")).toBe(false);
    expect(old.severity).toBe("ok");

    const boundary = analyzeCare(
      [prayer("p-edge", PRAYER_SEVERITY_DAYS - 0.01, { severity: "concern" })],
      opts(),
    );
    expect(boundary.signals.find((s) => s.code === "prayer_concern")).toMatchObject({ count: 1 });

    const crisis = analyzeCare([prayer("p-crisis", 1, { severity: "crisis", crisis: true })], opts());
    expect(crisis.severity).toBe("crisis");
    expect(crisis.signals.map((s) => s.code)).toEqual(["crisis"]);
    expect(crisis.signals.some((s) => s.code === "prayer_concern")).toBe(false);
    expect(crisis.stats.crisisFlags).toBe(1);
  });

  it("orders contact_request ahead of prayer_concern in fixed SIGNAL_ORDER and sorts level-first", () => {
    expect(Object.keys(SIGNAL_ORDER)).toHaveLength(8);
    expect(SIGNAL_ORDER.contact_request).toBeLessThan(SIGNAL_ORDER.prayer_concern);
    expect("prayer_watch" in SIGNAL_ORDER).toBe(false);

    const equalLevel = analyzeCare(
      [
        supportRequest("s1", 1),
        prayer("p-concern", 1, { severity: "concern" }),
        checkin("c1", 1, { wantsContact: true }),
      ],
      opts(),
    );
    expect(equalLevel.signals.map((s) => s.code)).toEqual([
      "support_request",
      "prayer_concern",
      "contact_request",
    ]);

    const watchOnlyContact = analyzeCare(
      [checkin("c2", 1, { wantsContact: true }), prayer("p-watch", 1, { severity: "watch" })],
      opts(),
    );
    expect(watchOnlyContact.signals.map((s) => s.code)).toEqual(["contact_request"]);
    expect(watchOnlyContact.severity).toBe("watch");
  });

  it("computes concern prayers from projected rows deterministically without placeholders", () => {
    const rows = [
      prayer("shared-c", 2, { severity: "concern", shareWithPastor: true, visibility: "group" }),
      prayer("unshared-c", 2, { severity: "concern", shareWithPastor: false, visibility: "leaders" }),
    ];
    const pastorVisible = rows.filter((p) => p.shareWithPastor);
    const a = analyzeCare(pastorVisible, opts("pastor"));
    expect(a.signals.find((s) => s.code === "prayer_concern")).toMatchObject({
      level: "concern",
      count: 1,
      evidenceIds: ["shared-c"],
    });
    expect(analyzeCare(pastorVisible, opts("pastor"))).toEqual(a);
  });
});
