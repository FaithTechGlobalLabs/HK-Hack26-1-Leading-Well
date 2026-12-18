import { describe, expect, it } from "vitest";
import { projectSeasonResults } from "../results";
import { computeGroupProfile, computeMemberProfile } from "../needs";
import { syntheticAnswers } from "../synthetic";
import { QUIZ_QUESTIONS } from "../../survey/questions";
import type { SurveyResponse } from "../../data/types";

function keysDeep(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) keysDeep(item, out);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      out.push(key);
      keysDeep(child, out);
    }
  }
  return out;
}

describe("season results projection", () => {
  it("returns counts, needs and recommendations without member names or raw free text", () => {
    const seeded = syntheticAnswers(5, { seed: 11, knowledge: 0.4, themes: ["anxiety"] });
    const responses: SurveyResponse[] = seeded.map((s, i) => ({
      id: `resp-${i}`,
      season_id: "season-demo",
      created_at: "2026-12-01T00:00:00.000Z",
      locale: "en",
      answers: s.answers,
      free_text_scrubbed: `Peter Chan will lead next week ${i}`,
      free_text_tags: {},
      share_with_leader: true,
      display_name: "Peter Chan",
      crisis_flag: i === 0,
    }));
    const profile = computeGroupProfile(responses.map((r) => computeMemberProfile(r.answers, QUIZ_QUESTIONS, r.free_text_tags)));
    const projection = projectSeasonResults(responses, profile, []);
    expect(projection.counts).toEqual({ responses: 5, crisis: 1 });
    expect(projection.needs).toBe(profile);
    const keys = keysDeep(projection);
    expect(keys).not.toContain("display_name");
    expect(keys).not.toContain("free_text_scrubbed");
    const json = JSON.stringify(projection);
    expect(json).not.toContain("Peter Chan");
    expect(json).not.toContain("will lead next week");
  });
});
