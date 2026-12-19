import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { SurveyOutcome, type SurveyResult } from "../crisis-resources";
import en from "../../../../messages/en.json";
import zh from "../../../../messages/zh-Hant.json";

function render(result: SurveyResult, locale: "en" | "zh-Hant" = "en") {
  const messages = { survey: locale === "en" ? en.survey : zh.survey };
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Hong_Kong">
      <SurveyOutcome result={result} locale={locale} />
    </NextIntlClientProvider>,
  );
}

function before(html: string, first: string, second: string) {
  const a = html.indexOf(first);
  const b = html.indexOf(second);
  expect(a).toBeGreaterThan(-1);
  expect(b).toBeGreaterThan(-1);
  expect(a).toBeLessThan(b);
}

describe("survey result help", () => {
  it("shows the Hong Kong helplines before the thank-you heading on a crisis submit", () => {
    const html = render({ ok: true, crisis: true, reason: null });
    before(html, 'data-testid="crisis-resources"', 'data-testid="survey-thanks-title"');
    expect(html).toContain("2389 2222");
  });

  it("shows the helplines first and the invalid error line below on a failed submit", () => {
    const html = render({ ok: false, crisis: false, reason: "invalid" });
    before(html, 'data-testid="crisis-resources"', 'data-testid="survey-error-message"');
    expect(html).toContain("Something went wrong");
  });

  it("shows the helplines first and the closed notice below when the season closed", () => {
    const html = render({ ok: false, crisis: false, reason: "closed" });
    before(html, 'data-testid="crisis-resources"', 'data-testid="survey-error-message"');
    expect(html).toContain("no longer open");
  });

  it("shows the helplines first and an error line when the submit action throws", () => {
    const html = render({ ok: false, crisis: false, reason: "error" });
    before(html, 'data-testid="crisis-resources"', 'data-testid="survey-error-message"');
    expect(html).toContain("Something went wrong");
  });

  it("keeps the quiet support block below the thank-you copy without crisis styling", () => {
    const html = render({ ok: true, crisis: false, reason: null });
    expect(html).not.toContain('data-testid="crisis-resources"');
    before(html, 'data-testid="survey-thanks-title"', "If you need someone to talk to");
  });

  it("renders Chinese helplines above the Chinese thank-you copy", () => {
    const html = render({ ok: true, crisis: true, reason: null }, "zh-Hant");
    before(html, 'data-testid="crisis-resources"', 'data-testid="survey-thanks-title"');
    expect(html).toContain("你不需要獨自面對");
    expect(html).toContain("謝謝你");
  });
});
