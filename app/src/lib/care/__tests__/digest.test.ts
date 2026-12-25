import { describe, expect, it } from "vitest";
import { buildWeeklyDigest, type WeeklyDigestItem } from "../digest";
import { analyzeCare } from "../engine";
import { visibleTimeline, type CareViewer } from "../privacy";
import { weekRange } from "../../pilot/scorecard";
import type { CareAnalysis, Evidence, Signal } from "../types";
import {
  DAY,
  NOW,
  answers,
  attendance,
  checkin,
  daysAgo,
  event,
  followUp,
  leaderCheckin,
  prayer,
  supportRequest,
} from "./fixtures";

const leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" };
const analysisFor = (evidence: Evidence[], now = NOW): CareAnalysis => analyzeCare(evidence, { now, scope: "leader" });

describe("buildWeeklyDigest", () => {
  it("uses the Hong Kong Monday-to-Monday week window and inclusive weekEnd cutoff", () => {
    expect(weekRange("2026-12-20T16:00:00.000Z")).toEqual({
      weekStart: "2026-12-20T16:00:00.000Z",
      weekEnd: "2026-12-27T16:00:00.000Z",
    });
    expect(weekRange("2026-12-27T15:59:59.999Z")).toEqual({
      weekStart: "2026-12-20T16:00:00.000Z",
      weekEnd: "2026-12-27T16:00:00.000Z",
    });
    expect(weekRange("2026-12-27T16:00:00.000Z")).toEqual({
      weekStart: "2026-12-27T16:00:00.000Z",
      weekEnd: "2027-01-03T16:00:00.000Z",
    });

    const now = "2026-12-20T16:00:00.000Z";
    const evidence: Evidence[] = [
      { ...followUp("f-end", 1), dueAt: "2026-12-27T16:00:00.000Z" },
      { ...followUp("f-after-end", 1), dueAt: "2026-12-27T16:00:00.001Z" },
      { ...followUp("f-invalid", 1), dueAt: "not-a-date" },
      { ...followUp("f-blank", 1), dueAt: "" },
      { ...followUp("f-future", 1), dueAt: "2026-12-23T04:00:00.000Z" },
    ];
    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis: { signals: [] }, now });
    expect(digest.weekStart).toBe(weekRange(now).weekStart);
    expect(digest.weekEnd).toBe(weekRange(now).weekEnd);
    expect(digest.items.map((i) => (i.kind === "follow_up" ? i.id : i.kind))).toEqual(["f-future", "f-end"]);
  });

  it("selects visible open and contacted follow-ups due by weekEnd with tie-breaks and safe fields", () => {
    const subject = "SECRET SUBJECT";
    const evidence: Evidence[] = [
      { ...followUp("f-done-overdue", 1, { status: "done", dueDaysAgo: 5 }), subject, title: "Done overdue" },
      { ...followUp("f-contact-overdue", 1, { status: "contacted", dueDaysAgo: 3 }), subject, title: "Contacted overdue" },
      { ...followUp("f-open-overdue", 1, { status: "open", dueDaysAgo: 4 }), subject, title: "Open overdue" },
      { ...followUp("f-tie-z", 1, { status: "open", dueDaysAgo: 1 }), subject, title: "Alpha" },
      { ...followUp("f-tie-a", 1, { status: "open", dueDaysAgo: 1 }), subject, title: "Beta" },
      { ...followUp("f-id-z", 1, { status: "open", dueDaysAgo: 0 }), subject, title: "Same title" },
      { ...followUp("f-id-a", 1, { status: "open", dueDaysAgo: 0 }), subject, title: "Same title" },
    ];
    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis: { signals: [] }, now: NOW });

    const followUps = digest.items.filter(
      (i): i is Extract<WeeklyDigestItem, { kind: "follow_up" }> => i.kind === "follow_up",
    );
    expect(followUps.map((i) => i.id)).toEqual([
      "f-open-overdue",
      "f-contact-overdue",
      "f-tie-z",
      "f-tie-a",
      "f-id-a",
      "f-id-z",
    ]);
    expect(followUps.map((i) => i.status)).toEqual(["open", "contacted", "open", "open", "open", "open"]);
    for (const item of followUps) {
      expect(Object.keys(item).sort()).toEqual(["dueAt", "id", "kind", "status", "title"]);
    }
    const json = JSON.stringify(digest);
    expect(json).not.toContain("SECRET SUBJECT");
    expect(json).not.toContain("displayName");
    expect(json).not.toContain("subject");
    expect(json).not.toContain("evidenceIds");
  });

  it("selects open support requests oldest first with trimmed body and no leader identity", () => {
    const evidence: Evidence[] = [
      { ...supportRequest("s-old", 5, "open"), message: "   ", leaderName: "LEADER SECRET NAME", leaderId: "leader-secret-id" },
      { ...supportRequest("s-tie-b", 3, "open") },
      { ...supportRequest("s-tie-a", 3, "open"), message: "  Need a hand  " },
      { ...supportRequest("s-resolved", 1, "resolved") },
    ];
    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis: { signals: [] }, now: NOW });

    expect(digest.items.map((i) => (i.kind === "support_request" ? i.id : i.kind))).toEqual([
      "s-old",
      "s-tie-a",
      "s-tie-b",
    ]);
    expect(digest.items[0]).toEqual({ kind: "support_request", id: "s-old", body: null, occurredAt: daysAgo(5) });
    expect(digest.items[1]).toMatchObject({ id: "s-tie-a", body: "Need a hand" });
    for (const item of digest.items) {
      expect(Object.keys(item).sort()).toEqual(["body", "id", "kind", "occurredAt"]);
    }
    const json = JSON.stringify(digest);
    expect(json).not.toContain("LEADER SECRET NAME");
    expect(json).not.toContain("leader-secret-id");
  });

  it("orders, dedupes and suppresses signals without leaking raw payloads", () => {
    const evidence: Evidence[] = [
      checkin("c-crisis", 1, { crisis: true, answers: answers(2, 2, 2, 2) }),
      checkin("c-contact", 2, { wantsContact: true, answers: answers(2, 2, 2, 2) }),
      checkin("c-prior-1", 18, { answers: answers(4.5, 4.5, 4.5, 4.5) }),
      checkin("c-prior-2", 19, { answers: answers(4.5, 4.5, 4.5, 4.5) }),
      checkin("c-prior-3", 20, { answers: answers(4.5, 4.5, 4.5, 4.5) }),
      checkin("c-recent-1", 8, { answers: answers(2, 2, 2, 2) }),
      checkin("c-recent-2", 9, { answers: answers(2, 2, 2, 2) }),
      checkin("c-recent-3", 10, { answers: answers(2, 2, 2, 2) }),
      leaderCheckin("l-leader-1", 1, "user-leader", { answers: answers(4, 4, 4, 4, 2) }),
      leaderCheckin("l-leader-2", 2, "user-leader", { answers: answers(4, 4, 4, 4, 2) }),
      supportRequest("s-open", 1, "open"),
      attendance("att-class-1", 45, { eventKind: "class", attended: 8, invited: 10 }),
      attendance("att-class-2", 38, { eventKind: "class", attended: 8, invited: 10 }),
      attendance("att-class-3", 14, { eventKind: "class", attended: 5, invited: 10 }),
      attendance("att-class-4", 7, { eventKind: "class", attended: 5, invited: 10 }),
      attendance("att-service-1", 46, { eventKind: "service", attended: 9, invited: 10 }),
      attendance("att-service-2", 40, { eventKind: "service", attended: 9, invited: 10 }),
      attendance("att-service-3", 13, { eventKind: "service", attended: 5, invited: 10 }),
      attendance("att-service-4", 6, { eventKind: "service", attended: 4, invited: 10 }),
      event("ev-event-1", 7),
      { ...followUp("f-overdue", 1), dueAt: daysAgo(8) },
      { ...followUp("f-ahead", 1), dueAt: new Date(Date.parse(NOW) + 2 * DAY).toISOString() },
    ];
    const analysis = analysisFor(evidence);
    const attendanceSignals = analysis.signals.filter((s) => s.code === "attendance_drop");
    expect(attendanceSignals.length).toBeGreaterThanOrEqual(2);
    expect(analysis.signals.some((s) => s.code === "overdue_follow_ups")).toBe(true);

    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis, now: NOW });
    const signalItems = digest.items.filter(
      (i): i is Extract<WeeklyDigestItem, { kind: "signal" }> => i.kind === "signal",
    );
    const expectedCodes: Signal["code"][] = [];
    for (const signal of analysis.signals) {
      if (signal.code === "overdue_follow_ups") continue;
      if (expectedCodes.includes(signal.code)) continue;
      expectedCodes.push(signal.code);
    }
    expect(signalItems.map((i) => i.code)).toEqual(expectedCodes);
    const attendanceItems = signalItems.filter((i) => i.code === "attendance_drop");
    expect(attendanceItems).toHaveLength(1);
    expect(attendanceItems[0].level).toBe(attendanceSignals[0].level);
    expect(signalItems.some((i) => i.code === "support_request")).toBe(true);
    expect(signalItems.some((i) => i.code === "overdue_follow_ups")).toBe(false);
    for (const item of signalItems) {
      expect(Object.keys(item).sort()).toEqual(["code", "kind", "level"]);
    }
    const signalJson = JSON.stringify(signalItems);
    expect(signalJson).not.toContain("evidenceIds");
    expect(signalJson).not.toContain("count");
    expect(signalJson).not.toContain("oldestDays");
    expect(signalJson).not.toContain("eventKind");

    const overdueSignal: Signal = {
      code: "overdue_follow_ups",
      level: "watch",
      evidenceIds: ["x"],
      count: 1,
      oldestDays: 8,
    };
    const futureOnly = buildWeeklyDigest({
      viewer: leader,
      evidence: [{ ...followUp("f-future-only", 1), dueAt: new Date(Date.parse(NOW) + 2 * DAY).toISOString() }],
      analysis: { signals: [overdueSignal] },
      now: NOW,
    });
    expect(futureOnly.items).toContainEqual({ kind: "signal", code: "overdue_follow_ups", level: "watch" });
  });

  it("orders follow-ups before support requests before signals and returns no items when nothing is actionable", () => {
    const evidence: Evidence[] = [
      checkin("c-crisis", 1, { crisis: true }),
      supportRequest("s-open", 1, "open"),
      { ...followUp("f-open", 1), dueAt: "2026-12-20T04:00:00.000Z" },
    ];
    const analysis = analysisFor(evidence);
    expect(analysis.signals.map((s) => s.code)).toEqual(["crisis", "support_request"]);
    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis, now: NOW });
    expect(digest.items.map((i) => i.kind)).toEqual(["follow_up", "support_request", "signal", "signal"]);
    expect(digest.items.map((i) => (i.kind === "signal" ? i.code : i.kind))).toEqual([
      "follow_up",
      "support_request",
      "crisis",
      "support_request",
    ]);

    const empty = buildWeeklyDigest({
      viewer: leader,
      evidence: [followUp("f-done", 1, { status: "done", dueDaysAgo: 3 }), supportRequest("s-resolved", 1, "resolved")],
      analysis: { signals: [] },
      now: NOW,
    });
    expect(empty.items).toEqual([]);
    expect(empty.weekStart).toBe(weekRange(NOW).weekStart);
    expect(empty.weekEnd).toBe(weekRange(NOW).weekEnd);
  });

  it("keeps redacted rows, notes, themes, subjects, leader identity and evidence ids out of the digest", () => {
    const evidence: Evidence[] = [
      checkin("anon-crisis", 1, { crisis: true, wantsContact: true, note: "TOP SECRET NOTE", themes: { grief: 3 } }),
      checkin("anon-contact", 1, { wantsContact: true, note: "TOP SECRET CONTACT", themes: { doubt: 2 } }),
      prayer("prayer-secret", 1, { body: "SECRET PRAYER BODY", themes: { illness: 2 } }),
      {
        ...followUp("f-private-subject", 1, { status: "open", dueDaysAgo: 1 }),
        subject: "PRIVATE SUBJECT NAME",
        title: "Call member",
      },
      { ...supportRequest("s-leader-secret", 1, "open"), leaderName: "Secret Leader Name", leaderId: "secret-leader-id" },
      {
        ...followUp("f-other-group", 1, { status: "open", dueDaysAgo: 1 }),
        groupId: "group-other",
        title: "Other group item",
      },
    ];
    const projected = visibleTimeline(leader, evidence);
    expect(projected.find((p) => p.evidence.id === "anon-crisis")?.redacted).toBe(true);
    expect(projected.find((p) => p.evidence.id === "anon-contact")?.redacted).toBe(true);

    const analysis = analysisFor(evidence);
    const digest = buildWeeklyDigest({ viewer: leader, evidence, analysis, now: NOW });
    const json = JSON.stringify(digest);
    for (const secret of [
      "TOP SECRET NOTE",
      "TOP SECRET CONTACT",
      "SECRET PRAYER BODY",
      "PRIVATE SUBJECT NAME",
      "Secret Leader Name",
      "secret-leader-id",
      "evidenceIds",
      "anon-crisis",
      "grief",
      "doubt",
      "illness",
      '"displayName"',
      '"subject"',
      "f-other-group",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(digest.items).toContainEqual({ kind: "signal", code: "crisis", level: "crisis" });
    const followUpItems = digest.items.filter(
      (i): i is Extract<WeeklyDigestItem, { kind: "follow_up" }> => i.kind === "follow_up",
    );
    expect(followUpItems.map((i) => i.id)).toEqual(["f-private-subject"]);
    for (const item of followUpItems) {
      expect(Object.keys(item).sort()).toEqual(["dueAt", "id", "kind", "status", "title"]);
    }
    const supportItems = digest.items.filter(
      (i): i is Extract<WeeklyDigestItem, { kind: "support_request" }> => i.kind === "support_request",
    );
    expect(supportItems).toHaveLength(1);
    expect(supportItems[0].body).toBe("I need support.");
  });
});
