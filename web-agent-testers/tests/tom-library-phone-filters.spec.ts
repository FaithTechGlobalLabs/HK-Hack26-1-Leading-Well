// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-library-phone-filters
// Trace hash: sha256:a24100109738d483328385fa53ea45741a6228f67512c975795a87ab56ce6efd
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type BrowserContext, type Locator, type Page } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3310",
});

/** A bug written as a test: reported while it is there, without stopping the path; reported again once fixed. */
async function knownBug(id: string, check: () => Promise<void>): Promise<void> {
  try {
    await check();
  } catch {
    test.info().annotations.push({ type: "known bug", description: `${id} is still there` });
    return;
  }
  test.info().annotations.push({ type: "bug fixed", description: `${id} now holds: record it as held in the trace` });
}

/** Tab n, counted from 1 in the order the tabs opened, once it is open. The steps after this one act in it. */
async function tab(context: BrowserContext, n: number): Promise<Page> {
  await expect.poll(() => context.pages().length, { message: `tab ${n} should be open` }).toBeGreaterThanOrEqual(n);
  const page = context.pages()[n - 1] as Page;
  await page.bringToFront();
  await page.waitForLoadState("domcontentloaded");
  return page;
}

/** The problems an accessibility measure finds on an element now: none when its check holds. */
async function problems(element: Locator, measure: (el: Element) => Measure): Promise<string[]> {
  // Said as a problem rather than waited for, so that expect.poll measures again until the element is there
  if ((await element.count()) === 0) return ["the element is not on the page"];
  return (await element.evaluate(measure)).problems;
}

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page, context }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as a leader via the demo button", async () => {
    await page.getByTestId("demo-leader").click();
  });
  await test.step("s3: Open the mobile header menu to check navigation links", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
  await test.step("s4: Close the mobile menu", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
  await test.step("s5: Tap the one-tap Resource library entry", async () => {
    await page.getByTestId("copy-weekly-digest").click();
  });
  await test.step("s6: Tap the Resource library one-tap link on /leader", async () => {
    await page.getByTestId("leader-resources-entry").click();
  });
  await test.step("s7", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    // Known bug s8-targetSize-1: this check was false when the path was recorded.
    await knownBug("s8-targetSize-1", async () => {
      await expect.poll(() => problems(page.getByTestId("resource-link-bp-theme-blessing-and-curse"), targetSize), { timeout: 2000 }).toEqual([]);
    });
  });
  await test.step("s9", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s10", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s11", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s12: Filter the library by the Anxiety and worry shelf", async () => {
    await page.getByTestId("resource-shelf-filter-anxiety").click();
  });
  await test.step("s13: Tap Browse all to clear the shelf filter", async () => {
    await page.getByTestId("resource-browse-all").click();
  });
  await test.step("s14", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s15", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s16", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s17: Search for prayer resources", async () => {
    await page.getByTestId("resource-search-input").fill("prayer");
  });
  await test.step("s18: Filter results to BibleProject source", async () => {
    await page.getByTestId("resource-source-select").selectOption({ label: "BibleProject" });
  });
  await test.step("s19: Submit the search filter", async () => {
    await page.getByTestId("resource-filter-submit").click();
  });
  await test.step("s20", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s21", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("7 resources", { exact: true })).toBeVisible(); // s21-visible-1
  });
  await test.step("s22: Open a resource title link to verify it works on phone", async () => {
    await page.getByTestId("resource-link-bp-how-to-read-book-of-psalms").click();
  });
  await test.step("s23", async () => {
    page = await tab(context, 2);
  });
  await test.step("s24", async () => {
    await page.close();
    page = await tab(context, 1);
  });
  await test.step("s25", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s26: Search for a nonsense string to check the empty state", async () => {
    await page.getByTestId("resource-search-input").fill("zzzznotfound");
  });
  await test.step("s27: Submit the empty search", async () => {
    await page.getByTestId("resource-filter-submit").click();
  });
  await test.step("s28", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s29", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("No matching resources", { exact: true })).toBeVisible(); // s29-visible-1
    await expect(page.getByRole("link", { name: "Browse all", exact: true }).nth(1)).toBeVisible(); // s29-visible-2
  });
  await test.step("s30: Use the Browse all recovery link from the empty search state", async () => {
    await page.getByRole("link", { name: "Browse all", exact: true }).nth(1).click();
  });
  await test.step("s31: Check mobile menu nav link count on resource library", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
  await test.step("s32: Close mobile menu", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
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
