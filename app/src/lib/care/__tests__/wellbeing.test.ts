import { describe, expect, it } from "vitest";
import {
  aggregateLeaderWellbeing,
  buildGrowthInsights,
  buildWellbeingTrend,
  CBI_CITATION,
  CBI_PERSONAL_ITEMS,
  CBI_RESPONSE_OPTIONS,
  GROWTH_MIN_COHORT,
  isWellbeingCheckInDue,
  LEADER_WELLBEING_MIN_RESPONDENTS,
  PARTNER_WELLBEING_CSV_HEADER,
  scoreCbiPersonal,
  toPartnerWellbeingCsv,
  WELLBEING_CADENCE_DAYS,
  WELLBEING_CONSENT_VERSION,
  type CbiItemId,
  type GrowthCheckin,
  type PartnerWellbeingSummary,
  type WellbeingAnswer,
  type WellbeingAssessment,
} from "../wellbeing";
import { DAY, NOW, answers } from "./fixtures";

const FULL_100: Record<CbiItemId, WellbeingAnswer> = {
  tired: 100,
  physically_exhausted: 100,
  emotionally_exhausted: 100,
  cant_take_it: 100,
  worn_out: 100,
  weak_illness: 100,
};

const FULL_0: Record<CbiItemId, WellbeingAnswer> = {
  tired: 0,
  physically_exhausted: 0,
  emotionally_exhausted: 0,
  cant_take_it: 0,
  worn_out: 0,
  weak_illness: 0,
};

function assessment(
  id: string,
  leaderId: string,
  submittedAt: string,
  score: number,
  extra: Partial<WellbeingAssessment> = {},
): WellbeingAssessment {
  return {
    id,
    churchId: "church-demo",
    groupId: "group-demo",
    leaderId,
    answers: FULL_0,
    score,
    submittedAt,
    shareWithPastor: false,
    consentVersion: WELLBEING_CONSENT_VERSION,
    ...extra,
  };
}

function daysAgo(days: number): string {
  return new Date(Date.parse(NOW) - days * DAY).toISOString();
}

describe("CBI Personal Burnout definition", () => {
  it("reproduces the six official items and response options verbatim", () => {
    expect(CBI_PERSONAL_ITEMS.map((item) => item.text)).toEqual([
      "How often do you feel tired?",
      "How often are you physically exhausted?",
      "How often are you emotionally exhausted?",
      'How often do you think: "I can\'t take it anymore"?',
      "How often do you feel worn out?",
      "How often do you feel weak and susceptible to illness?",
    ]);
    expect(CBI_PERSONAL_ITEMS).toHaveLength(6);
    expect(new Set(CBI_PERSONAL_ITEMS.map((item) => item.id)).size).toBe(6);
    expect(CBI_RESPONSE_OPTIONS).toEqual([
      { value: 100, label: "Always" },
      { value: 75, label: "Often" },
      { value: 50, label: "Sometimes" },
      { value: 25, label: "Seldom" },
      { value: 0, label: "Never/almost never" },
    ]);
    expect(CBI_CITATION).toContain("Borritz M et al. 2006 (Scand J Public Health 34:49-58)");
    expect(CBI_CITATION).toContain("Kristensen TS et al. 2005 (Work & Stress 19(3):192-207)");
    expect(WELLBEING_CONSENT_VERSION).toBe("2026-12-wellbeing-1");
    expect(WELLBEING_CADENCE_DAYS).toBe(30);
    expect(LEADER_WELLBEING_MIN_RESPONDENTS).toBe(5);
    expect(GROWTH_MIN_COHORT).toBe(3);
  });
});

describe("scoreCbiPersonal", () => {
  it("scores all-Always as 100 and all-Never as 0", () => {
    expect(scoreCbiPersonal(FULL_100)).toEqual({ score: 100, answered: 6 });
    expect(scoreCbiPersonal(FULL_0)).toEqual({ score: 0, answered: 6 });
  });

  it("averages answered items with no reverse scoring", () => {
    expect(
      scoreCbiPersonal({
        tired: 100,
        physically_exhausted: 75,
        emotionally_exhausted: 50,
        cant_take_it: 25,
        worn_out: 0,
        weak_illness: 100,
      }),
    ).toEqual({ score: 350 / 6, answered: 6 });

    expect(
      scoreCbiPersonal({ tired: 100, physically_exhausted: 75, emotionally_exhausted: 50 }),
    ).toEqual({ score: 75, answered: 3 });
  });

  it("treats fewer than three answered items as a non-responder", () => {
    expect(scoreCbiPersonal({})).toBeNull();
    expect(scoreCbiPersonal({ tired: 100, worn_out: 50 })).toBeNull();
  });

  it("rejects values outside the five response options", () => {
    expect(() => scoreCbiPersonal({ ...FULL_100, tired: 30 as WellbeingAnswer })).toThrow(RangeError);
    expect(() => scoreCbiPersonal({ ...FULL_100, tired: 150 as WellbeingAnswer })).toThrow(RangeError);
    expect(() => scoreCbiPersonal({ ...FULL_100, tired: "100" as unknown as WellbeingAnswer })).toThrow(
      RangeError,
    );
    expect(() => scoreCbiPersonal({ tired: 30 as WellbeingAnswer })).toThrow(RangeError);
  });
});

describe("isWellbeingCheckInDue", () => {
  it("is due when there is no previous assessment", () => {
    expect(isWellbeingCheckInDue(null, NOW)).toBe(true);
    expect(isWellbeingCheckInDue(undefined, NOW)).toBe(true);
  });

  it("is due at or after 30 days and not before", () => {
    expect(isWellbeingCheckInDue(daysAgo(29), NOW)).toBe(false);
    expect(isWellbeingCheckInDue(daysAgo(30), NOW)).toBe(true);
    expect(isWellbeingCheckInDue(daysAgo(31), NOW)).toBe(true);
    expect(isWellbeingCheckInDue(new Date(Date.parse(NOW) + DAY).toISOString(), NOW)).toBe(false);
    expect(isWellbeingCheckInDue(daysAgo(30), new Date(NOW))).toBe(true);
  });
});

describe("buildWellbeingTrend", () => {
  it("hides the trend below three points and sorts points oldest to newest", () => {
    const two = buildWellbeingTrend([
      assessment("b", "leader-a", daysAgo(30), 50),
      assessment("a", "leader-a", daysAgo(60), 75),
    ]);
    expect(two.visible).toBe(false);
    expect(two.points).toEqual([
      { submittedAt: daysAgo(60), score: 75 },
      { submittedAt: daysAgo(30), score: 50 },
    ]);
    expect(buildWellbeingTrend([]).visible).toBe(false);
  });

  it("becomes visible at three points without exposing assessment internals", () => {
    const trend = buildWellbeingTrend([
      assessment("c", "leader-a", daysAgo(1), 25),
      assessment("a", "leader-a", daysAgo(60), 75),
      assessment("b", "leader-a", daysAgo(30), 50),
    ]);
    expect(trend.visible).toBe(true);
    expect(trend.points.map((p) => p.score)).toEqual([75, 50, 25]);
    expect(Object.keys(trend.points[0])).toEqual(["submittedAt", "score"]);
    expect(JSON.stringify(trend)).not.toContain("leader-a");
  });
});

describe("aggregateLeaderWellbeing", () => {
  it("suppresses with fewer than five distinct leaders", () => {
    const result = aggregateLeaderWellbeing([
      assessment("a1", "leader-a", daysAgo(40), 100),
      assessment("b1", "leader-b", daysAgo(40), 75),
      assessment("c1", "leader-c", daysAgo(40), 50),
      assessment("d1", "leader-d", daysAgo(40), 25),
    ]);
    expect(result).toEqual({ suppressed: true, respondents: 4 });
    expect("averageScore" in result).toBe(false);
  });

  it("takes the latest assessment per leader, counts once, and rounds to one decimal", () => {
    const result = aggregateLeaderWellbeing([
      assessment("a-old", "leader-a", daysAgo(80), 100),
      assessment("a-new", "leader-a", daysAgo(10), 0),
      assessment("b1", "leader-b", daysAgo(40), 100),
      assessment("c1", "leader-c", daysAgo(40), 100),
      assessment("d1", "leader-d", daysAgo(40), 100),
      assessment("e1", "leader-e", daysAgo(40), 25),
      assessment("f1", "leader-f", daysAgo(40), 0),
    ]);
    // Latest scores: 0, 100, 100, 100, 25, 0 => 325 / 6 = 54.166... -> 54.2
    expect(result).toEqual({ suppressed: false, respondents: 6, averageScore: 54.2 });
    expect(JSON.stringify(result)).not.toContain("leader-");
  });

  it("supports a custom floor and zero assessments", () => {
    expect(aggregateLeaderWellbeing([], { minRespondents: 0 })).toEqual({ suppressed: true, respondents: 0 });
    expect(
      aggregateLeaderWellbeing(
        [assessment("a1", "leader-a", daysAgo(1), 80), assessment("b1", "leader-b", daysAgo(1), 40)],
        { minRespondents: 2 },
      ),
    ).toEqual({ suppressed: false, respondents: 2, averageScore: 60 });
  });
});

describe("buildGrowthInsights", () => {
  const checkins: GrowthCheckin[] = [
    { answers: answers(5, 1, 3, 5), themes: { anxiety: 2, rest: 1 } },
    { answers: answers(4, 2, 3, 5), themes: { anxiety: 1, grief: 1 } },
    { answers: answers(4, 2, 3, 4, 5), themes: { rest: 1, doubt: 1 } },
  ];

  it("suppresses below the three-check-in floor", () => {
    expect(buildGrowthInsights(checkins.slice(0, 2))).toEqual({
      suppressed: true,
      checkins: 2,
      dimensions: null,
      themes: [],
    });
    expect(buildGrowthInsights([])).toEqual({ suppressed: true, checkins: 0, dimensions: null, themes: [] });
  });

  it("averages pulse dimensions to one decimal and ranks themes by count then tag", () => {
    const growth = buildGrowthInsights(checkins);
    expect(growth.suppressed).toBe(false);
    expect(growth.checkins).toBe(3);
    expect(growth.dimensions).toEqual({ walk: 4.3, prayer: 1.7, fellowship: 3, peace: 4.7 });
    expect(growth.themes).toEqual([
      { tag: "anxiety", count: 3 },
      { tag: "rest", count: 2 },
      { tag: "doubt", count: 1 },
      { tag: "grief", count: 1 },
    ]);
    expect(buildGrowthInsights(checkins, { minCohort: 4 }).suppressed).toBe(true);
  });
});

describe("toPartnerWellbeingCsv", () => {
  const summary: PartnerWellbeingSummary = {
    consentingLeaders: 5,
    assessments: 12,
    leaderAggregate: { suppressed: false, respondents: 5, averageScore: 55 },
    growth: {
      suppressed: false,
      checkins: 6,
      dimensions: { walk: 3.5, prayer: 2.2, fellowship: 4, peace: 3.1 },
      themes: [{ tag: "anxiety", count: 3 }],
    },
  };

  it("emits one aggregate row set with a header row", () => {
    const csv = toPartnerWellbeingCsv(summary);
    expect(csv.trimEnd().split("\n")).toEqual([
      PARTNER_WELLBEING_CSV_HEADER,
      "leaders_consented,5,5,false",
      "wellbeing_assessments,12,5,false",
      "leader_wellbeing_average,55,5,false",
      "growth_checkins,6,6,false",
      "growth_walk,3.5,6,false",
      "growth_prayer,2.2,6,false",
      "growth_fellowship,4,6,false",
      "growth_peace,3.1,6,false",
    ]);
  });

  it("blanks aggregates below their floor and flags them suppressed", () => {
    const csv = toPartnerWellbeingCsv({
      consentingLeaders: 2,
      assessments: 3,
      leaderAggregate: { suppressed: true, respondents: 2 },
      growth: { suppressed: true, checkins: 2, dimensions: null, themes: [] },
    });
    expect(csv).toContain("leader_wellbeing_average,,2,true\n");
    expect(csv).toContain("growth_checkins,2,2,false\n");
    expect(csv).toContain("growth_walk,,2,true\n");
    expect(csv).not.toContain("growth_anxiety");
  });

  it("contains no church, leader or email identifiers", () => {
    const leaky = {
      ...summary,
      churchId: "church-demo",
      churchName: "Grace Community Church (demo)",
      leaderId: "user-leader",
      leaderName: "Leader Demo",
      email: "leader@example.org",
    } as PartnerWellbeingSummary;
    const csv = toPartnerWellbeingCsv(leaky);
    for (const secret of ["church-demo", "Grace Community Church", "Leader Demo", "user-leader", "example.org", "@"]) {
      expect(csv).not.toContain(secret);
    }
  });
});
