import { describe, expect, it } from "vitest";
import { LOCALES, isSupportedLocale, localeFromAcceptLanguage, localeFromCookie, normaliseLocale } from "../locale";

describe("locale validation", () => {
  it("accepts only supported locale values from cookies", () => {
    expect(localeFromCookie("en")).toBe("en");
    expect(localeFromCookie("zh-Hant")).toBe("zh-Hant");
    expect(localeFromCookie("en-US")).toBeNull();
    expect(localeFromCookie("zh")).toBeNull();
    expect(localeFromCookie("fr")).toBeNull();
    expect(localeFromCookie(undefined)).toBeNull();
  });

  it("resolves Accept-Language tags to supported locales", () => {
    expect(localeFromAcceptLanguage("zh-HK,zh;q=0.9,en;q=0.8")).toBe("zh-Hant");
    expect(localeFromAcceptLanguage("en-GB;q=0.9,fr;q=0.8")).toBe("en");
    expect(localeFromAcceptLanguage("fr-FR,de;q=0.9")).toBeNull();
    expect(localeFromAcceptLanguage("zh-Hant")).toBe("zh-Hant");
    expect(localeFromAcceptLanguage(null)).toBeNull();
  });

  it("keeps the supported list and normaliser aligned", () => {
    expect([...LOCALES]).toEqual(["en", "zh-Hant"]);
    expect(LOCALES.every(isSupportedLocale)).toBe(true);
    expect(isSupportedLocale("zh")).toBe(false);
    expect(normaliseLocale("zh-TW")).toBe("zh-Hant");
    expect(normaliseLocale("en-US")).toBe("en");
    expect(normaliseLocale("  ")).toBeNull();
  });
});
