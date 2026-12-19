import { describe, expect, it } from "vitest";
import {
  LEADER_SURVEY_ITEMS,
  SURVEY_ITEM_KEYS,
  cycleKeyFrom,
  isPhaseOpen,
  phaseFor,
  scrubSurveyComment,
  upsertLeaderSurveyRow,
  validateLeaderSurveyAnswers,
  type LeaderSurveyAnswers,
  type LeaderSurveyResponse,
} from "../survey";

const answers = (n = 4): LeaderSurveyAnswers =>
  Object.fromEntries(SURVEY_ITEM_KEYS.map((k) => [k, n])) as LeaderSurveyAnswers;

describe("leader pilot survey", () => {
  it("selects before or after from pilot_started_at and after_survey_at", () => {
    const timing = { pilotStartedAt: "2026-12-01T00:00:00.000Z", afterSurveyAt: "2026-12-15T00:00:00.000Z" };
    expect(phaseFor(timing, "2026-11-30T00:00:00.000Z")).toBeNull();
    expect(phaseFor(timing, "2026-12-02T00:00:00.000Z")).toBe("before");
    expect(phaseFor(timing, "2026-12-15T00:00:00.000Z")).toBe("after");
    expect(phaseFor({ pilotStartedAt: "2026-12-01T00:00:00.000Z", afterSurveyAt: null }, "2027-01-01T00:00:00.000Z")).toBe("before");
    expect(isPhaseOpen("after", timing, "2026-12-14T23:59:59.000Z")).toBe(false);
    expect(isPhaseOpen("after", timing, "2026-12-15T00:00:00.000Z")).toBe(true);
    expect(isPhaseOpen("before", timing, "2026-12-15T00:00:00.000Z")).toBe(false);
  });

  it("requires all six Likert items in range", () => {
    expect(validateLeaderSurveyAnswers(answers(4))).toEqual({ ok: true, answers: answers(4) });
    expect(validateLeaderSurveyAnswers({ confidence_support: 4 }).ok).toBe(false);
    expect(validateLeaderSurveyAnswers({ ...answers(4), prep_burden: 6 })).toEqual({ ok: false, error: "range" });
    expect(validateLeaderSurveyAnswers({ ...answers(4), prep_burden: 3.5 })).toEqual({ ok: false, error: "range" });
  });

  it("scrubs PII from comments", () => {
    expect(scrubSurveyComment("My name is Peter Chan")).toBe("My name is [name]");
    expect(scrubSurveyComment("   ")).toBeNull();
    expect(scrubSurveyComment(null)).toBeNull();
  });

  it("keeps one response per leader, phase and cycle on resubmission", () => {
    const cycleKey = cycleKeyFrom("2026-12-01T12:00:00.000Z");
    expect(cycleKey).toBe("2026-12-01");
    const base = { churchId: "church-a", groupId: "group-a", leaderId: "leader-a", phase: "before" as const, cycleKey };
    const first = upsertLeaderSurveyRow([], { ...base, answers: answers(3), comment: "My name is Peter Chan" }, () => "survey-1", () => "2026-12-02T00:00:00.000Z");
    expect(first.rows).toHaveLength(1);
    expect(first.response.comment).toBe("My name is [name]");
    const second = upsertLeaderSurveyRow(first.rows, { ...base, answers: answers(5), comment: "updated" }, () => "survey-2", () => "2026-12-03T00:00:00.000Z");
    expect(second.rows).toHaveLength(1);
    expect(second.response.id).toBe("survey-1");
    expect(second.response.answers.confidence_support).toBe(5);
    expect(second.response.submittedAt).toBe("2026-12-03T00:00:00.000Z");
    const rows: LeaderSurveyResponse[] = second.rows;
    expect(rows[0].phase).toBe("before");
  });

  it("defines six survey items", () => {
    expect(LEADER_SURVEY_ITEMS).toHaveLength(6);
    expect(new Set(SURVEY_ITEM_KEYS).size).toBe(6);
  });
});
