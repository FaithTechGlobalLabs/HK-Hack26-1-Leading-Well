// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-whatsapp-tom-link-panel-390-unconfigured
// Trace hash: sha256:de6839df604414bf38a93911787bf75fcdf551c6be1190ccffc398d2ee7c1bd5
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["iPhone 14"],
  defaultBrowserType: "chromium",
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3322",
});

/** The problems an accessibility measure finds on an element now: none when its check holds. */
async function problems(element: Locator, measure: (el: Element) => Measure): Promise<string[]> {
  // Said as a problem rather than waited for, so that expect.poll measures again until the element is there
  if ((await element.count()) === 0) return ["the element is not on the page"];
  return (await element.evaluate(measure)).problems;
}

test("tom: Check the WhatsApp link panel and hub card on a 390px phone", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as demo leader to check the WhatsApp link panel", async () => {
    await page.getByTestId("demo-leader").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader(#.*)?$/); // s2-url-1
  });
  await test.step("s3: Open leader care page for group-demo", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s4: Scroll to find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5: Find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6: Find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s7: Find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8: Find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s9: Find WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s10: Bring full WhatsApp link panel into view", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s11: Scroll down to WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s12: Show full WhatsApp link panel", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Link WhatsApp", { exact: true })).toBeVisible(); // s12-visible-1
    await expect.poll(() => problems(page.getByTestId("whatsapp-link-start"), targetSize)).toEqual([]); // s12-targetSize-2
    await expect.poll(() => problems(page.getByRole("button", { name: "Copy", exact: true }), targetSize)).toEqual([]); // s12-targetSize-3
  });
  await test.step("s13: Generate one-time WhatsApp link code", async () => {
    await page.getByTestId("whatsapp-link-start").click();
  });
  await test.step("s14: See pending link code block below generate button", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Your one-time link code (valid for 10 minutes)", { exact: true })).toBeVisible(); // s14-visible-1
    await expect.poll(() => problems(page.getByTestId("whatsapp-link-start"), targetSize)).toEqual([]); // s14-targetSize-3
    await expect(page.getByText("wa.me", { exact: true }).filter({ visible: true })).toHaveCount(0); // s14-notVisible-4
    await expect(page.getByTestId("whatsapp-pending-code")).toBeVisible(); // s14-visible-2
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
