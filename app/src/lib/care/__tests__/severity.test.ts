import { describe, expect, it } from "vitest";
import { analyseCareFreeText } from "../../ai";
import { keywordSeverity, maxPrayerSeverity, normalizePrayerSeverity } from "../severity";
import { prayerSeverityOf } from "../types";

describe("prayer severity keyword floor", () => {
  it("returns none for empty or neutral text", () => {
    expect(keywordSeverity("")).toBe("none");
    expect(keywordSeverity("   ")).toBe("none");
    expect(keywordSeverity("Thank you for a peaceful week.")).toBe("none");
    expect(keywordSeverity("感謝主，這週平安。")).toBe("none");
  });

  it("matches crisis keywords in English and Traditional Chinese", () => {
    expect(keywordSeverity("I feel suicidal and see no way out.")).toBe("crisis");
    expect(keywordSeverity("I want to end my life.")).toBe("crisis");
    expect(keywordSeverity("我真係想死，唔想生存。")).toBe("crisis");
    expect(keywordSeverity("我成日被打，好驚。")).toBe("crisis");
  });

  it("matches concern keywords in English and Traditional Chinese", () => {
    expect(keywordSeverity("My mother is in hospital and I feel overwhelmed.")).toBe("concern");
    expect(keywordSeverity("I am struggling with grief after the loss.")).toBe("concern");
    expect(keywordSeverity("我最近好焦慮，壓力好大，快崩潰。")).toBe("concern");
    expect(keywordSeverity("爸爸住院做手術，我好擔心。")).toBe("concern");
  });

  it("matches watch keywords in English and Traditional Chinese", () => {
    expect(keywordSeverity("I feel lonely and worried about my exams.")).toBe("watch");
    expect(keywordSeverity("I am tired and struggling to pray.")).toBe("watch");
    expect(keywordSeverity("我最近好孤單，有點迷惘。")).toBe("watch");
  });

  it("uses the highest matched tier", () => {
    expect(keywordSeverity("I feel lonely and worried, and my dad is in hospital.")).toBe("concern");
    expect(keywordSeverity("I am overwhelmed and lonely, and I want to hurt myself.")).toBe("crisis");
    expect(keywordSeverity("我好擔心，又好驚，真係想死。")).toBe("crisis");
  });

  it("uses word boundaries for English keywords", () => {
    expect(keywordSeverity("The concert was amazing.")).toBe("none");
    expect(keywordSeverity("She is an excellent organiser.")).toBe("none");
  });

  it("orders and normalizes tiers", () => {
    expect(maxPrayerSeverity("none", "watch")).toBe("watch");
    expect(maxPrayerSeverity("concern", "watch")).toBe("concern");
    expect(maxPrayerSeverity("crisis", "concern")).toBe("crisis");
    expect(normalizePrayerSeverity("concern")).toBe("concern");
    expect(normalizePrayerSeverity("unknown")).toBe("none");
    expect(normalizePrayerSeverity(null)).toBe("none");
  });

  it("treats legacy crisis prayers as crisis and missing tiers as none", () => {
    expect(prayerSeverityOf({ crisis: true })).toBe("crisis");
    expect(prayerSeverityOf({ crisis: false, severity: "watch" })).toBe("watch");
    expect(prayerSeverityOf({ crisis: false, severity: "concern" })).toBe("concern");
    expect(prayerSeverityOf({ crisis: false, severity: "crisis" })).toBe("crisis");
    expect(prayerSeverityOf({ crisis: false })).toBe("none");
  });
});

describe("care free-text analysis fallback", () => {
  it("returns the deterministic keyword tier when AI is unavailable", async () => {
    const concern = await analyseCareFreeText("My mother is in hospital and I feel overwhelmed.");
    expect(concern.severity).toBe("concern");
    expect(concern.crisis).toBe(false);
    expect(concern.needs).toBeTypeOf("object");

    const crisis = await analyseCareFreeText("I want to end my life.");
    expect(crisis.severity).toBe("crisis");
    expect(crisis.crisis).toBe(true);

    const empty = await analyseCareFreeText("   ");
    expect(empty).toEqual({ needs: {}, crisis: false, severity: "none" });
  });
});
