import { describe, expect, it } from "vitest";
import { buildWeeklyDigest, type WeeklyDigest, type WeeklyDigestItem } from "../digest";
import { formatWeeklyDigestText } from "../digest-text";
import { analyzeCare } from "../engine";
import type { CareViewer } from "../privacy";
import type { Evidence } from "../types";
import { NOW, checkin, followUp, prayer, supportRequest } from "./fixtures";

const leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" };

function digestWith(items: WeeklyDigestItem[]): WeeklyDigest {
  return {
    weekStart: "2026-12-13T16:00:00.000Z",
    weekEnd: "2026-12-20T16:00:00.000Z",
    items,
  };
}

describe("formatWeeklyDigestText", () => {
  it("formats the group name, Hong Kong week range and every item in digest order", () => {
    const digest = digestWith([
      {
        kind: "follow_up",
        id: "f-open",
        title: "Check in with Ben after two missed meetings",
        status: "open",
        dueAt: "2026-12-16T04:00:00.000Z",
      },
      {
        kind: "follow_up",
        id: "f-contacted",
        title: "Call Mei",
        status: "contacted",
        dueAt: "2026-12-18T15:00:00.000Z",
      },
      {
        kind: "support_request",
        id: "s-body",
        body: "I feel under-equipped to support a member walking through grief.",
        occurredAt: "2026-12-15T02:00:00.000Z",
      },
      {
        kind: "support_request",
        id: "s-empty",
        body: null,
        occurredAt: "2026-12-17T02:00:00.000Z",
      },
      { kind: "signal", code: "crisis", level: "crisis" },
      { kind: "signal", code: "overdue_follow_ups", level: "watch" },
    ]);

    expect(formatWeeklyDigestText({ groupName: "Tuesday Night Care Group", digest })).toBe(
      [
        "Tuesday Night Care Group",
        "This week (2026-12-14 to 2026-12-20)",
        "",
        "- Follow-up (Open), due 2026-12-16: Check in with Ben after two missed meetings",
        "- Follow-up (Contacted), due 2026-12-18: Call Mei",
        "- Support request (2026-12-15): I feel under-equipped to support a member walking through grief.",
        "- Support request (2026-12-17)",
        "- Signal: Safety concern",
        "- Signal: Overdue follow-ups",
      ].join("\n"),
    );
  });

  it("maps every signal code to its English label in digest order", () => {
    const digest = digestWith([
      { kind: "signal", code: "overdue_follow_ups", level: "concern" },
      { kind: "signal", code: "leader_capacity", level: "watch" },
      { kind: "signal", code: "crisis", level: "crisis" },
      { kind: "signal", code: "attendance_drop", level: "watch" },
      { kind: "signal", code: "support_request", level: "concern" },
      { kind: "signal", code: "low_trend", level: "concern" },
      { kind: "signal", code: "contact_request", level: "watch" },
    ]);

    const text = formatWeeklyDigestText({ groupName: "Care Group", digest });
    expect(text.split("\n").slice(3)).toEqual([
      "- Signal: Overdue follow-ups",
      "- Signal: Leader capacity low",
      "- Signal: Safety concern",
      "- Signal: Attendance dropped",
      "- Signal: Leader support request",
      "- Signal: Low or declining check-ins",
      "- Signal: Member asked for contact",
    ]);
  });

  it("converts item dates and the week range to Hong Kong calendar days", () => {
    const digest: WeeklyDigest = {
      weekStart: "2026-12-20T16:00:00.000Z",
      weekEnd: "2026-12-27T16:00:00.000Z",
      items: [
        { kind: "follow_up", id: "f-late", title: "Late check-in", status: "open", dueAt: "2026-12-20T15:59:59.999Z" },
        { kind: "support_request", id: "s-next", body: null, occurredAt: "2026-12-20T16:00:00.000Z" },
      ],
    };

    const text = formatWeeklyDigestText({ groupName: "Care Group", digest });
    expect(text).toContain("This week (2026-12-21 to 2026-12-27)");
    expect(text).toContain("- Follow-up (Open), due 2026-12-20: Late check-in");
    expect(text).toContain("- Support request (2026-12-21)");
  });

  it("returns the header, week range and empty-state line for an empty digest", () => {
    const text = formatWeeklyDigestText({ groupName: "Care Group", digest: digestWith([]) });
    expect(text).toBe(["Care Group", "This week (2026-12-14 to 2026-12-20)", "", "No actions this week."].join("\n"));
  });

  it("leaves hidden member text, subjects, leader identity, evidence ids and emails out of the summary", () => {
    const evidence: Evidence[] = [
      checkin("anon-crisis", 1, {
        crisis: true,
        wantsContact: true,
        note: "Some days I feel hopeless. Email me at leader@example.org",
        themes: { grief: 3 },
      }),
      prayer("prayer-secret", 1, { body: "I am wrestling with doubt.", themes: { doubt: 2 } }),
      {
        ...followUp("f-secret-subject", 1, { status: "open", dueDaysAgo: 1 }),
        subject: "PRIVATE SUBJECT NAME",
        title: "Call member",
      },
      {
        ...supportRequest("s-leader-secret", 1, "open"),
        message: "Need a hand with the group.",
        leaderName: "Secret Leader Name",
        leaderId: "secret-leader-id",
      },
    ];
    const digest = buildWeeklyDigest({
      viewer: leader,
      evidence,
      analysis: analyzeCare(evidence, { now: NOW, scope: "leader" }),
      now: NOW,
    });

    const text = formatWeeklyDigestText({ groupName: "Tuesday Night Care Group", digest });
    expect(text).toContain("Call member");
    expect(text).toContain("Need a hand with the group.");
    expect(text).toContain("Signal: Safety concern");
    for (const secret of [
      "Some days I feel hopeless",
      "leader@example.org",
      "wrestling with doubt",
      "PRIVATE SUBJECT NAME",
      "Secret Leader Name",
      "secret-leader-id",
      "anon-crisis",
      "prayer-secret",
      "f-secret-subject",
      "s-leader-secret",
      "evidenceIds",
      "displayName",
      "subject",
      "grief",
      "doubt",
    ]) {
      expect(text).not.toContain(secret);
    }
  });
});
