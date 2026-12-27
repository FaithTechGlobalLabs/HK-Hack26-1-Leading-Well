import { describe, expect, it } from "vitest";
import { buildPilotScorecard, toScorecardCsv, type ScorecardInput } from "../scorecard";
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
