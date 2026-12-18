import { describe, expect, it } from "vitest";
import {
  aggregateOperatorScorecards,
  isOperatorEmail,
  parseOperatorEmails,
  toOperatorCsv,
  type OperatorChurchScorecard,
} from "../operator";
import type { PilotScorecard, SurveyItemScore, WeeklyScorecard } from "../scorecard";

const week = (o: Partial<WeeklyScorecard> = {}): WeeklyScorecard => ({
  weekStart: "2026-12-07T00:00:00.000Z",
  weekEnd: "2026-12-14T00:00:00.000Z",
  activeLeaders: 2,
  leadersCheckedIn: 1,
  leaderCheckinRate: 0.5,
  memberPrayers: 3,
  answeredPrayers: 1,
  prayedCount: 5,
  activeGroups: 2,
  activeGroupsWithPrayer: 1,
  prayerActivityRate: 0.5,
  ...o,
});

const item = (key: SurveyItemScore["itemKey"], beforeMean: number | null, afterMean: number | null): SurveyItemScore => ({
  itemKey: key,
  beforeMean,
  afterMean,
  delta: beforeMean != null && afterMean != null ? afterMean - beforeMean : null,
});

function church(churchId: string, churchName: string, flags: number, met: number, open = 0): OperatorChurchScorecard {
  const scorecard: PilotScorecard = {
    churchId,
    periodStart: "2026-12-07T00:00:00.000Z",
    periodEnd: "2026-12-14T00:00:00.000Z",
    flags: Array.from({ length: flags }, (_, i) => ({
      flagId: `${churchId}-f${i}`,
      kind: "crisis_checkin",
      groupId: `${churchId}-g`,
      createdAt: "2026-12-08T00:00:00.000Z",
      firstContactAt: i < met ? "2026-12-08T01:00:00.000Z" : null,
      hoursToFirstContact: i < met ? 1 : null,
      met48h: i < met,
      open: i >= met,
    })),
    openFlags: Array.from({ length: open }, (_, i) => ({
      flagId: `${churchId}-o${i}`,
      kind: "support_request",
      groupId: `${churchId}-g`,
      createdAt: "2026-12-08T00:00:00.000Z",
      firstContactAt: null,
      hoursToFirstContact: null,
      met48h: false,
      open: true,
    })),
    flagsMet48h: met,
    contactRate48h: flags ? met / flags : null,
    weeks: [week()],
    survey: {
      invitedLeaders: 2,
      beforeCount: 2,
      afterCount: 1,
      matchedPairs: 1,
      matchedRate: 0.5,
      items: [item("confidence_support", 3, 4)],
    },
  };
  return { churchId, churchName, pilotKey: churchId, scorecard };
}

describe("operator allowlist", () => {
  it("parses comma-separated emails with case and dedupe", () => {
    expect(parseOperatorEmails(" Ops@Example.org, bad, second@example.org,ops@example.org ")).toEqual([
      "ops@example.org",
      "second@example.org",
    ]);
    expect(parseOperatorEmails(undefined)).toEqual([]);
  });

  it("rejects missing or non-allowlisted emails", () => {
    const list = parseOperatorEmails("ops@example.org");
    expect(isOperatorEmail("OPS@example.org", list)).toBe(true);
    expect(isOperatorEmail("pastor@example.org", list)).toBe(false);
    expect(isOperatorEmail(null, list)).toBe(false);
  });
});

describe("operator aggregate", () => {
  it("weights the 48-hour rate as met over total flags and sums weekly activity", () => {
    const agg = aggregateOperatorScorecards([church("c1", "Church 1", 2, 1), church("c2", "Church 2", 1, 1)]);
    expect(agg.flags).toBe(3);
    expect(agg.flagsMet48h).toBe(2);
    expect(agg.contactRate48h).toBeCloseTo(2 / 3, 3);
    expect(agg.survey.matchedPairs).toBe(2);
    expect(agg.survey.invitedLeaders).toBe(4);
    expect(agg.weeks[0].leadersCheckedIn).toBe(2);
    expect(agg.weeks[0].activeLeaders).toBe(4);
    expect(agg.weeks[0].leaderCheckinRate).toBe(0.5);
    expect(agg.weeks[0].memberPrayers).toBe(6);
    expect(agg.weeks[0].prayedCount).toBe(10);
  });

  it("exports per-church and aggregate CSV with no member data", () => {
    const entries = [church("c1", "Church 1", 1, 1), church("c2", "Church 2", 1, 0)];
    const csv = toOperatorCsv({
      period: { start: "2026-12-07T00:00:00.000Z", end: "2026-12-14T00:00:00.000Z" },
      churches: entries,
      aggregate: aggregateOperatorScorecards(entries),
    });
    expect(csv).toContain("# church,c1,Church 1");
    expect(csv).toContain("# church,c2,Church 2");
    expect(csv).toContain("# aggregate");
    expect(csv).toContain("aggregate,2,1,0.5");
    expect(csv).not.toContain("Peter");
    expect(csv).not.toContain("prayer body");
  });
});
