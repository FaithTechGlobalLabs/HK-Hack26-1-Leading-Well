import { describe, expect, it } from "vitest";
import { buildPilotScorecard, toScorecardCsv, type ScorecardInput } from "../scorecard";
import { aggregateOperatorScorecards, toOperatorCsv } from "../operator";
import { SURVEY_ITEM_KEYS, type LeaderSurveyAnswers, type LeaderSurveyResponse } from "../survey";
import { careNote, checkin, followUp, leaderCheckin, prayer, supportRequest } from "../../care/__tests__/fixtures";
import type { Evidence } from "../../care/types";

const T = "2026-12-07T00:00:00.000Z";
const at = (hours: number) => new Date(Date.parse(T) + hours * 3_600_000).toISOString();
const flag = (id = "flag-1", groupId = "group-demo") => ({ ...checkin(id, 0, { crisis: true, groupId }), createdAt: T, occurredAt: T }) as Evidence;
const note = (id: string, hours: number, groupId = "group-demo") => ({ ...careNote(id, 0, { groupId }), createdAt: at(hours), occurredAt: at(hours) }) as Evidence;
const fu = (id: string, createdHours: number, completedHours: number | null = null, groupId = "group-demo") => ({
  ...followUp(id, 0, { groupId, status: completedHours == null ? "open" : "done" }),
  createdAt: at(createdHours),
  occurredAt: at(createdHours),
  completedAt: completedHours == null ? null : at(completedHours),
}) as Evidence;
const fuCustom = (
  id: string,
  opts: {
    createdHours: number;
    contactedHours?: number | null;
    completedHours?: number | null;
    status?: "open" | "contacted" | "done";
    statusHistory?: { status: "open" | "contacted" | "done"; byId: string; byName: string | null; at: string }[];
  },
) => ({
  ...followUp(id, 0, {
    groupId: "group-demo",
    status: opts.status ?? (opts.completedHours != null ? "done" : opts.contactedHours != null ? "contacted" : "open"),
  }),
  createdAt: at(opts.createdHours),
  occurredAt: at(opts.createdHours),
  contactedAt: opts.contactedHours == null ? null : at(opts.contactedHours),
  completedAt: opts.completedHours == null ? null : at(opts.completedHours),
  statusHistory: opts.statusHistory ?? [],
}) as Evidence;
const ans = (n: number): LeaderSurveyAnswers => Object.fromEntries(SURVEY_ITEM_KEYS.map((k) => [k, n])) as LeaderSurveyAnswers;
const survey = (leaderId: string, phase: "before" | "after", n: number, submittedAt = at(1)): LeaderSurveyResponse => ({
  id: `${leaderId}-${phase}`,
  churchId: "church-demo",
  groupId: "group-demo",
  leaderId,
  phase,
  cycleKey: "2026-12-07",
  answers: ans(n),
  comment: null,
  submittedAt,
});

function input(evidence: Evidence[], over: Partial<ScorecardInput> = {}): ScorecardInput {
  return {
    churchId: "church-demo",
    periodStart: T,
    periodEnd: at(24 * 14),
    evidence,
    leaders: [
      { userId: "leader-a", role: "leader" },
      { userId: "leader-b", role: "leader" },
    ],
    groups: [{ id: "group-demo" }],
    surveys: [],
    ...over,
  };
}

describe("pilot scorecard flags", () => {
  it("meets the 48-hour rule at 47h59m and misses at 48h01m", () => {
    const met = buildPilotScorecard(input([flag(), note("n1", 47 + 59 / 60)])).flags[0];
    expect(met.met48h).toBe(true);
    expect(met.hoursToFirstContact).toBeCloseTo(47.9833, 3);
    expect(met.open).toBe(false);
    const missed = buildPilotScorecard(input([flag(), note("n2", 48 + 1 / 60)])).flags[0];
    expect(missed.met48h).toBe(false);
    expect(missed.hoursToFirstContact).toBeCloseTo(48.0167, 3);
  });

  it("uses the earliest care note or follow-up as first contact", () => {
    const out = buildPilotScorecard(input([flag(), note("n", 2), fu("f", 5)])).flags[0];
    expect(out.firstContactAt).toBe(at(2));
    expect(out.met48h).toBe(true);
  });

  it("does not count a follow-up before the flag", () => {
    const out = buildPilotScorecard(input([flag(), fu("before", -1)])).flags[0];
    expect(out.firstContactAt).toBeNull();
    expect(out.open).toBe(true);
    expect(out.met48h).toBe(false);
  });

  it("counts a follow-up completed after the flag even when created earlier", () => {
    const out = buildPilotScorecard(input([flag(), fu("cross", -2, 3)])).flags[0];
    expect(out.firstContactAt).toBe(at(3));
    expect(out.met48h).toBe(true);
  });

  it("counts a contacted follow-up within 48 hours as first contact", () => {
    const out = buildPilotScorecard(
      input([flag(), fuCustom("contacted-3h", { createdHours: -1, contactedHours: 3, status: "contacted" })]),
    ).flags[0];
    expect(out.firstContactAt).toBe(at(3));
    expect(out.hoursToFirstContact).toBe(3);
    expect(out.met48h).toBe(true);
    expect(out.open).toBe(false);
  });

  it("credits contacted then done at the earlier contacted time", () => {
    const out = buildPilotScorecard(
      input([
        flag(),
        fuCustom("contacted-then-done", { createdHours: -1, contactedHours: 3, completedHours: 72, status: "done" }),
      ]),
    ).flags[0];
    expect(out.firstContactAt).toBe(at(3));
    expect(out.hoursToFirstContact).toBe(3);
    expect(out.met48h).toBe(true);
    expect(out.open).toBe(false);
  });

  it("counts a contacted time after 48 hours as a miss but not open", () => {
    const out = buildPilotScorecard(
      input([flag(), fuCustom("contacted-50h", { createdHours: -1, contactedHours: 50, status: "contacted" })]),
    ).flags[0];
    expect(out.firstContactAt).toBe(at(50));
    expect(out.hoursToFirstContact).toBe(50);
    expect(out.met48h).toBe(false);
    expect(out.open).toBe(false);
  });

  it("uses completion after the flag when earlier contact happened before the flag", () => {
    const out = buildPilotScorecard(
      input([
        flag(),
        fuCustom("pre-flag-contact", { createdHours: -2, contactedHours: -1, completedHours: 3, status: "done" }),
      ]),
    ).flags[0];
    expect(out.firstContactAt).toBe(at(3));
    expect(out.met48h).toBe(true);
    expect(out.open).toBe(false);
  });

  it("uses a legacy status-history contacted entry when contactedAt is null", () => {
    const out = buildPilotScorecard(
      input([
        flag(),
        fuCustom("legacy-contact", {
          createdHours: -1,
          contactedHours: null,
          status: "contacted",
          statusHistory: [{ status: "contacted", byId: "user-leader", byName: "Leader Demo", at: at(4) }],
        }),
      ]),
    ).flags[0];
    expect(out.firstContactAt).toBe(at(4));
    expect(out.hoursToFirstContact).toBe(4);
    expect(out.met48h).toBe(true);
    expect(out.open).toBe(false);
  });

  it("keeps an open support request in the open flags list with no contact", () => {
    const support = { ...supportRequest("support-1", 0), groupId: "group-demo", createdAt: T, occurredAt: T } as Evidence;
    const card = buildPilotScorecard(input([support]));
    expect(card.flags).toHaveLength(1);
    expect(card.openFlags).toHaveLength(1);
    expect(card.openFlags[0]).toMatchObject({ kind: "support_request", groupId: "group-demo", firstContactAt: null, met48h: false });
  });

  it("counts a crisis check-in plus a support request as two flags", () => {
    const support = { ...supportRequest("support-2", 0), groupId: "group-demo", createdAt: at(1), occurredAt: at(1) } as Evidence;
    const card = buildPilotScorecard(input([flag(), support]));
    expect(card.flags).toHaveLength(2);
    expect(card.flags.map((f) => f.kind).sort()).toEqual(["crisis_checkin", "support_request"]);
  });
});

describe("pilot scorecard weekly activity", () => {
  it("computes leader check-in, prayer counts and active groups per week", () => {
    const p1 = { ...prayer("p1", 0, { groupId: "group-demo", author: { role: "member", displayName: "Ben" } }), createdAt: at(1), occurredAt: at(1), prayedCount: 2 } as Evidence;
    const p2 = { ...prayer("p2", 0, { groupId: "group-demo-2", author: { role: "member", displayName: null } }), createdAt: at(2), occurredAt: at(2), prayedCount: 1 } as Evidence;
    const p3 = { ...prayer("p3", 0, { groupId: "group-demo", status: "answered", author: { role: "member", displayName: null } }), createdAt: at(2), occurredAt: at(2), answeredAt: at(3), prayedCount: 0 } as Evidence;
    const lc = { ...leaderCheckin("lc", 0, "leader-a"), createdAt: at(1), occurredAt: at(1) } as Evidence;
    const card = buildPilotScorecard(input([p1, p2, p3, lc]));
    const w = card.weeks[0];
    expect(w.activeLeaders).toBe(2);
    expect(w.leadersCheckedIn).toBe(1);
    expect(w.leaderCheckinRate).toBe(0.5);
    expect(w.memberPrayers).toBe(3);
    expect(w.answeredPrayers).toBe(1);
    expect(w.prayedCount).toBe(3);
    expect(w.activeGroups).toBe(2);
    expect(w.activeGroupsWithPrayer).toBe(2);
    expect(w.prayerActivityRate).toBe(1);
  });
});

describe("pilot scorecard survey", () => {
  it("uses only leaders with both phases in the same cycle for matched means", () => {
    const card = buildPilotScorecard(input([], { surveys: [survey("l1", "before", 2), survey("l1", "after", 4), survey("l2", "before", 5)] }));
    expect(card.survey.invitedLeaders).toBe(2);
    expect(card.survey.beforeCount).toBe(2);
    expect(card.survey.afterCount).toBe(1);
    expect(card.survey.matchedPairs).toBe(1);
    expect(card.survey.matchedRate).toBe(0.5);
    expect(card.survey.items[0]).toMatchObject({ beforeMean: 2, afterMean: 4, delta: 2 });
  });

  it("exports aggregate CSV only, with no names or free text", () => {
    const card = buildPilotScorecard(input([flag(), note("n", 2)], { surveys: [survey("l1", "before", 2), survey("l1", "after", 4)] }));
    const csv = toScorecardCsv(card);
    expect(csv).toContain("crisis_checkin");
    expect(csv).toContain("survey_item");
    expect(csv).not.toContain("Peter");
    expect(csv).not.toContain("Leader Demo");
  });
});

const sharedCrisis = (id: string, createdHours = 0, over: Record<string, unknown> = {}): Evidence => ({
  ...checkin(id, 0, {
    groupId: "group-demo",
    crisis: true,
    author: { role: "member", displayName: null, shareWithLeader: true, shareWithPastor: true },
  }),
  createdAt: at(createdHours),
  occurredAt: at(createdHours),
  ...over,
} as Evidence);

const memberFollowUp = (id: string, createdHours: number, over: Record<string, unknown> = {}): Evidence => ({
  ...followUp(id, 0, { groupId: "group-demo" }),
  createdAt: at(createdHours),
  occurredAt: at(createdHours),
  ...over,
} as Evidence);

describe("pilot scorecard leader-confirmed outreach and parallel legacy", () => {
  it("credits 0 new flags on two flags plus one unrelated care note while legacy credits both", () => {
    const card = buildPilotScorecard(input([sharedCrisis("f-a", 0), sharedCrisis("f-b", 1), note("n1", 3)]));
    expect(card.outreach!.reachableCount).toBe(2);
    expect(card.outreach!.met48hCount).toBe(0);
    expect(card.outreach!.flags.every((f) => !f.met48h && f.outreachConfirmedAt === null)).toBe(true);
    expect(card.outreach!.legacyOnlyMetCount).toBe(2);
    expect(card.legacy!.flagsMet48h).toBe(2);
    expect(card.legacy!.flagCount).toBe(2);
    expect(card.legacy!.openFlags).toBe(0);
    expect(card.legacy!.contactRate48h).toBe(1);
    expect(card.flagsMet48h).toBe(2);
    expect(card.contactRate48h).toBe(1);
  });

  it("gives zero new credit to follow-up creation even when subject matches the member name", () => {
    const card = buildPilotScorecard(
      input([
        sharedCrisis("f-a", 0),
        memberFollowUp("fu-new", 3, { subject: "Member X", title: "Visit Member X", contactedAt: null, completedAt: null }),
      ]),
    );
    const flagA = card.outreach!.flags.find((f) => f.flagId === "f-a")!;
    expect(flagA.met48h).toBe(false);
    expect(flagA.outreachConfirmedAt).toBeNull();
    expect(card.outreach!.met48hCount).toBe(0);
    expect(card.outreach!.unconfirmedCount).toBe(2);
  });

  it("credits only the confirmed flag at +10h and counts the other in unconfirmedCount", () => {
    const card = buildPilotScorecard(
      input([
        sharedCrisis("f-a", 0, { outreachConfirmedAt: at(10) }),
        sharedCrisis("f-b", 1, { outreachConfirmedAt: null }),
      ]),
    );
    const a = card.outreach!.flags.find((f) => f.flagId === "f-a")!;
    const b = card.outreach!.flags.find((f) => f.flagId === "f-b")!;
    expect(a).toMatchObject({ kind: "crisis_checkin", met48h: true, hoursToConfirmation: 10, outreachConfirmedAt: at(10) });
    expect(b).toMatchObject({ met48h: false, hoursToConfirmation: null, outreachConfirmedAt: null });
    expect(card.outreach!.met48hCount).toBe(1);
    expect(card.outreach!.unconfirmedCount).toBe(1);
    expect(card.outreach!.contactRate48h).toBe(0.5);
    expect(card.outreach!.legacyOnlyMetCount).toBe(0);
  });

  it("treats +50h confirmation as non-null, unconfirmedCount-exempt and met48h false", () => {
    const card = buildPilotScorecard(input([sharedCrisis("f-a", 0, { outreachConfirmedAt: at(50) }), note("n-legacy", 2)]));
    expect(card.outreach!.flags[0]).toMatchObject({
      outreachConfirmedAt: at(50),
      hoursToConfirmation: 50,
      met48h: false,
    });
    expect(card.outreach!.met48hCount).toBe(0);
    expect(card.outreach!.unconfirmedCount).toBe(0);
    expect(card.outreach!.contactRate48h).toBe(0);
    expect(card.outreach!.legacyOnlyMetCount).toBe(1);
  });

  it("uses outreachConfirmedAt over later completion and rejects pre-flag or invalid timestamps", () => {
    const card = buildPilotScorecard(
      input([
        memberFollowUp("fu-done", 0, { status: "done", completedAt: at(72), outreachConfirmedAt: at(3) }),
        sharedCrisis("f-pre", 10, { outreachConfirmedAt: at(8) }),
        sharedCrisis("f-bad", 20, { outreachConfirmedAt: "not-a-date" }),
      ]),
    );
    const done = card.outreach!.flags.find((f) => f.flagId === "fu-done")!;
    const pre = card.outreach!.flags.find((f) => f.flagId === "f-pre")!;
    const bad = card.outreach!.flags.find((f) => f.flagId === "f-bad")!;
    expect(done).toMatchObject({ kind: "member_follow_up", outreachConfirmedAt: at(3), hoursToConfirmation: 3, met48h: true });
    expect(pre).toMatchObject({ outreachConfirmedAt: null, hoursToConfirmation: null, met48h: false });
    expect(bad).toMatchObject({ outreachConfirmedAt: null, hoursToConfirmation: null, met48h: false });
    expect(card.outreach!.unconfirmedCount).toBe(2);
    expect(card.outreach!.met48hCount).toBe(1);
  });

  it("credits only outreachConfirmedAt, never contactedAt, completedAt or statusHistory", () => {
    const card = buildPilotScorecard(
      input([
        sharedCrisis("f-a", 0),
        fuCustom("contacted-early", { createdHours: -1, contactedHours: 2, completedHours: 4, status: "done" }),
      ]),
    );
    const a = card.outreach!.flags.find((f) => f.flagId === "f-a")!;
    expect(a.met48h).toBe(false);
    expect(a.outreachConfirmedAt).toBeNull();
  });

  it("excludes leader-authored crisis check-ins from reachable and open-invitation counts", () => {
    const lc = { ...leaderCheckin("lc-1", 0, "leader-a", { groupId: "group-demo" }), crisis: true, createdAt: T, occurredAt: T } as Evidence;
    const card = buildPilotScorecard(input([lc]));
    expect(card.outreach!.reachableCount).toBe(0);
    expect(card.outreach!.openInvitationCount).toBe(0);
    expect(card.outreach!.flags).toHaveLength(0);
    expect(card.legacy!.flagCount).toBe(1);
  });

  it("counts unshared member crisis and wantsContact check-ins only in openInvitationCount even with confirmation", () => {
    const unsharedCrisis = checkin("u-crisis", 0, {
      groupId: "group-demo",
      crisis: true,
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
    });
    const unsharedWant = checkin("u-want", 0, {
      groupId: "group-demo",
      wantsContact: true,
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
    });
    const plainUnshared = checkin("u-plain", 0, { groupId: "group-demo" });
    const ev = [
      { ...unsharedCrisis, createdAt: T, occurredAt: T, outreachConfirmedAt: at(2) },
      { ...unsharedWant, createdAt: at(1), occurredAt: at(1), outreachConfirmedAt: at(2) },
      { ...plainUnshared, createdAt: at(2), occurredAt: at(2) },
    ] as Evidence[];
    const card = buildPilotScorecard(input(ev));
    expect(card.outreach!.openInvitationCount).toBe(2);
    expect(card.outreach!.reachableCount).toBe(0);
    expect(card.outreach!.flags).toHaveLength(0);
    expect(card.outreach!.met48hCount).toBe(0);
    expect(JSON.stringify(card.outreach!.flags)).not.toContain("u-crisis");
    expect(JSON.stringify(card.outreach!.flags)).not.toContain("u-want");
  });

  it("includes shared wantsContact as contact_request, filters blank subjects, keeps done follow-ups and leaks no subject to CSV", () => {
    const want = checkin("want-1", 0, {
      groupId: "group-demo",
      crisis: false,
      wantsContact: true,
      author: { role: "member", displayName: null, shareWithLeader: true, shareWithPastor: true },
    });
    const card = buildPilotScorecard(
      input([
        { ...want, createdAt: T, occurredAt: T } as Evidence,
        memberFollowUp("fu-blank", 2, { subject: "  ", status: "done" }),
        memberFollowUp("fu-named", 3, { subject: "Member X", title: "Call Member X", status: "done", completedAt: at(20) }),
      ]),
    );
    const kinds = card.outreach!.flags.map((f) => [f.flagId, f.kind]).sort();
    expect(kinds).toEqual([
      ["fu-named", "member_follow_up"],
      ["want-1", "contact_request"],
    ]);
    expect(card.outreach!.reachableCount).toBe(2);
    expect(card.outreach!.unconfirmedCount).toBe(2);
    const csv = toScorecardCsv(card);
    expect(csv).not.toContain("Member X");
    expect(csv).not.toContain("fu-named");
  });

  it("excludes support_request from outreach and tracks supportResponse via resolvedAt only", () => {
    const s1 = { ...supportRequest("s-1", 0, "resolved"), createdAt: T, occurredAt: T, resolvedAt: at(10) } as Evidence;
    const s2 = { ...supportRequest("s-2", 0, "resolved"), createdAt: T, occurredAt: T, resolvedAt: at(60) } as Evidence;
    const s3 = { ...supportRequest("s-3", 0, "open"), createdAt: at(2), occurredAt: at(2), resolvedAt: null } as Evidence;
    const card = buildPilotScorecard(input([s1, s2, s3, sharedCrisis("f-a", 0)]));
    expect(card.outreach!.reachableCount).toBe(1);
    expect(card.outreach!.flags.map((f) => f.flagId)).toEqual(["f-a"]);
    expect(card.legacy!.flagCount).toBe(4);
    expect(card.supportResponse).toEqual({
      count: 3,
      resolvedWithin48h: 1,
      rate48h: 0.3333,
      medianHoursToResolve: 35,
    });
  });

  it("sets metricLabel, explicit CSV columns and null rates on empty reachable set", () => {
    const empty = buildPilotScorecard(input([]));
    expect(empty.outreach!.metricLabel).toBe("leader-confirmed");
    expect(empty.outreach!.contactRate48h).toBeNull();
    expect(empty.outreach!.reachableCount).toBe(0);
    expect(empty.supportResponse!.rate48h).toBeNull();

    const card = buildPilotScorecard(input([sharedCrisis("f-a", 0, { outreachConfirmedAt: at(5) })]));
    const scorecardCsv = toScorecardCsv(card);
    expect(scorecardCsv).toContain("legacyContactRate48h");
    expect(scorecardCsv).toContain("leaderConfirmedContactRate48h");
    expect(scorecardCsv).toContain("reachableFlagCount");
    expect(scorecardCsv).toContain("openInvitationCount");
    expect(scorecardCsv).toContain("legacyOnlyMetCount");
    expect(scorecardCsv).toContain("leader-confirmed");

    const entry = { churchId: card.churchId, churchName: "Church A", pilotKey: null, scorecard: card };
    const aggregate = aggregateOperatorScorecards([entry]);
    expect(aggregate.leaderConfirmedContactRate48h).toBe(1);
    expect(aggregate.reachableFlagCount).toBe(1);
    const opCsv = toOperatorCsv({
      period: { start: T, end: at(24 * 14) },
      churches: [entry],
      aggregate,
    });
    expect(opCsv).toContain("legacyContactRate48h");
    expect(opCsv).toContain("leaderConfirmedContactRate48h");
    expect(opCsv).toContain("reachableFlagCount");
    expect(opCsv).toContain("openInvitationCount");
    expect(opCsv).toContain("leader-confirmed");
  });

  it("weights operator aggregate leader-confirmed rate by summed counts and sorts outreach flags by createdAt then flagId", () => {
    const mk = (churchId: string, met: number, total: number) => ({
      churchId,
      churchName: churchId,
      pilotKey: null,
      scorecard: buildPilotScorecard({
        ...input(
          Array.from({ length: total }, (_, i) =>
            sharedCrisis(`${churchId}-f${i}`, i, i < met ? { outreachConfirmedAt: at(2) } : {}),
          ),
          { churchId },
        ),
      }),
    });
    const entries = [mk("c1", 2, 4), mk("c2", 1, 1)];
    const agg = aggregateOperatorScorecards(entries);
    expect(agg.leaderConfirmedMet48h).toBe(3);
    expect(agg.reachableFlagCount).toBe(5);
    expect(agg.leaderConfirmedContactRate48h).toBe(0.6);
    expect(agg.contactRate48h).not.toBeNull();

    const unsorted = buildPilotScorecard(
      input([
        sharedCrisis("z-flag", 5),
        sharedCrisis("b-flag", 2),
        sharedCrisis("a-flag", 2),
        sharedCrisis("out-of-window", -1, { outreachConfirmedAt: at(1) }),
      ]),
    );
    expect(unsorted.outreach!.flags.map((f) => f.flagId)).toEqual(["a-flag", "b-flag", "z-flag"]);
  });
});
