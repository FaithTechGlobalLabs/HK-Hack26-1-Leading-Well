// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-library-search-and-filter
// Trace hash: sha256:b25deeb16f88833c7045a5ab4843dfdd7d88ce3a3823363fabcc01a451139bc2
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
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
  await test.step("s2: Sign in as leader for search and filter checks", async () => {
    await page.getByTestId("demo-leader").click();
  });
  await test.step("s3: Open resource library", async () => {
    await page.getByTestId("leader-resources-entry").click();
  });
  await test.step("s4: Search resources for anxiety", async () => {
    await page.getByTestId("resource-search-input").fill("anxiety");
  });
  await test.step("s5: Submit search for anxiety", async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByText("12 resources", { exact: true })).toBeVisible(); // s5-visible-1
    await expect(page.getByText("Anxious for Nothing (Max Lucado)", { exact: true })).toBeVisible(); // s5-visible-2
    // Known bug s5-targetSize-3: this check was false when the path was recorded.
    await knownBug("s5-targetSize-3", async () => {
      await expect.poll(() => problems(page.getByTestId("resource-link-rn-anxious-for-nothing"), targetSize), { timeout: 2000 }).toEqual([]);
    });
  });
  await test.step("s6: Filter anxiety search results to BibleProject source", async () => {
    await page.getByTestId("resource-source-select").selectOption({ label: "BibleProject" });
  });
  await test.step("s7: Apply source filter", async () => {
    await page.getByTestId("resource-filter-submit").click();
    await expect(page.getByText("7 resources", { exact: true })).toBeVisible(); // s7-visible-1
  });
  await test.step("s8", async () => {
    await page.getByTestId("resource-source-select").selectOption({ label: "RightNow Media" });
  });
  await test.step("s9", async () => {
    await page.getByTestId("resource-filter-submit").click();
    await expect(page.getByText("5 resources", { exact: true })).toBeVisible(); // s9-visible-1
  });
  await test.step("s10", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s11: Verify secondary Resources link on group care page opens the resource library", async () => {
    await page.getByRole("link", { name: "Resources", exact: true }).click();
  });
  await test.step("s12: Open full resource library from group care Resources section", async () => {
    await page.getByTestId("leader-resources-entry-group-demo").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader\/resources(#.*)?$/); // s12-url-1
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
