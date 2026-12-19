import { describe, expect, it } from "vitest";
import {
  CONSENT_COPY,
  CONSENT_KEYS,
  PILOT_CONSENT_VERSION,
  consentRequired,
  hasAcceptedConsent,
} from "../consent";

describe("pilot consent versioning", () => {
  it("accepts only the current version", () => {
    expect(hasAcceptedConsent(PILOT_CONSENT_VERSION)).toBe(true);
    expect(consentRequired(PILOT_CONSENT_VERSION)).toBe(false);
    expect(hasAcceptedConsent(null)).toBe(false);
    expect(consentRequired(undefined)).toBe(true);
    expect(hasAcceptedConsent("2026-11-pilot-0")).toBe(false);
    expect(consentRequired("2026-11-pilot-0")).toBe(true);
  });

  it("has every consent key in both locales and no external agreement artefacts", () => {
    for (const locale of ["en", "zh"] as const) {
      const copy = CONSENT_COPY[locale];
      for (const key of CONSENT_KEYS) expect(copy[key].trim().length).toBeGreaterThan(0);
      const joined = CONSENT_KEYS.map((k) => copy[k]).join(" ");
      expect(joined).not.toMatch(/https?:\/\//);
      expect(joined.toLowerCase()).not.toContain("signature");
      expect(joined).not.toContain("簽署");
    }
  });
});
