// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-whatsapp-nadia-link-panel-unconfigured
// Trace hash: sha256:c65a1dfb783b8dbba6ec1821a9b2d75c5da08cf10e779322dbda4dc031cedc2e
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3321",
});

/** The problems an accessibility measure finds on an element now: none when its check holds. */
async function problems(element: Locator, measure: (el: Element) => Measure): Promise<string[]> {
  // Said as a problem rather than waited for, so that expect.poll measures again until the element is there
  if ((await element.count()) === 0) return ["the element is not on the page"];
  return (await element.evaluate(measure)).problems;
}

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as demo leader to open the group care page", async () => {
    await page.getByTestId("demo-leader").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader(#.*)?$/); // s2-url-1
  });
  await test.step("s3: Open group care hub where WhatsApp linking lives", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s4: Scroll to find the Link WhatsApp panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5: Keep scrolling to find Link WhatsApp", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6: Keep scrolling to find Link WhatsApp", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s7: Scroll further to find Link WhatsApp panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Group code", { exact: true })).toBeVisible(); // s7-visible-1
    await expect(page.getByTestId("whatsapp-link-start")).toBeVisible(); // s7-visible-2
    await expect.poll(() => problems(page.getByTestId("whatsapp-link-start"), targetSize)).toEqual([]); // s7-targetSize-3
    await expect(page.getByText("SHBLVD", { exact: true })).toBeVisible(); // s7-visible-4
  });
  await test.step("s8: Generate a one-time WhatsApp link code", async () => {
    await page.getByTestId("whatsapp-link-start").click();
  });
  await test.step("s9: See the rest of the pending link code block and regenerate button", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByTestId("whatsapp-pending-code")).toBeVisible(); // s9-visible-1
    await expect(page.getByText("Your one-time link code (valid for 10 minutes)", { exact: true })).toBeVisible(); // s9-visible-2
  });
  await test.step("s10: Regenerate the link code to verify a fresh code and expiry", async () => {
    await page.getByTestId("whatsapp-link-start").click();
    await expect(page.getByTestId("whatsapp-pending-code")).toBeVisible(); // s10-visible-1
  });
});

// The measures of the accessibility checks above, run in the page. They are copied from
// web-agent-testers (scripts/a11y.ts), so that this test needs nothing but Playwright.

/** What a measure found: the values in words, and the problems (none when the check holds). */
interface Measure {
  /** What was measured, in words: sizes, colours, ratios. */
  measured: string;
  /** Why the check does not hold, one sentence each; empty when it holds. */
  problems: string[];
  /** Where the measured elements are, in CSS px in their document's viewport, to ring them on a screenshot. */
  boxes: { x: number; y: number; w: number; h: number }[];
  /** Why the measure cannot decide, such as a text on a photo: then a check is neither true nor false. */
  unmeasured?: string;
}

/**
 * The size of a target (WCAG 2.5.8): at least 24 by 24 CSS px, as drawn. A link inside a
 * sentence is left out, as the rule does. The rule's spacing exception (a smaller target with
 * nothing else within 24 px) is not applied: a small target is hard to hit wherever it is.
 */
function targetSize(el: Element): Measure {
  const r = el.getBoundingClientRect();
  const px = (n: number): string => String(Math.round(n * 10) / 10);
  const size = `${px(r.width)} x ${px(r.height)} px`;
  const boxes = [{ x: r.left, y: r.top, w: r.width, h: r.height }];
  const text = (e: Element): string => ((e as HTMLElement).innerText ?? e.textContent ?? "").replace(/\s+/g, " ").trim();
  const block = el.closest("p,li,dd,td,blockquote,figcaption");
  const inline = (el.ownerDocument.defaultView as Window).getComputedStyle(el).display === "inline";
  if (el.tagName === "A" && inline && block && text(block).length > text(el).length + 10) {
    return { measured: `${size}, a link inside a sentence: the 24 px rule leaves it out`, problems: [], boxes };
  }
  const short = [r.width < 24 ? "wide" : "", r.height < 24 ? "high" : ""].filter(Boolean).join(" and ");
  return { measured: `${size} (a target needs 24 x 24 px)`, problems: short ? [`the target is ${size}: under 24 px ${short}`] : [], boxes };
}
