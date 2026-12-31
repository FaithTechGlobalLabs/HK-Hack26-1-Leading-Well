// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-leader-prayer-board
// Trace hash: sha256:3a1cdcc55855349bcf1bdaeec8507519a1a1e693f673319f00e4afb86d343542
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
  await test.step("s2: Sign in as a leader to inspect leader prayer board and Group journey", async () => {
    await page.getByTestId("demo-leader").click();
  });
  await test.step("s3: Open the Tuesday Night Care Group care page", async () => {
    await page.getByTestId("open-care-hub").click();
  });
  await test.step("s4", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s7", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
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
  await test.step("s12", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s13", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s14: Check the action offered on a concern prayer alert", async () => {
    await page.getByRole("button", { name: "Start follow-up", exact: true }).nth(0).click();
  });
  await test.step("s15: Jump to leader Prayer board section", async () => {
    await page.getByRole("link", { name: "Prayer board", exact: true }).click();
  });
  await test.step("s16", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s17: Jump to Group journey to check weekly prayer counts and pulse suppression", async () => {
    await page.getByText("5", { exact: true }).nth(1).click();
  });
  await test.step("s18", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s19: Jump to Group journey section", async () => {
    await page.getByRole("link", { name: "Group journey", exact: true }).click();
  });
  await test.step("s20", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s21", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s22", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s23", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s24", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s25", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s26", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s27", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s28", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s29", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s30", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s31", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s32", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s33", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s34", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s35", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s36", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s37", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s38", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s39", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s40", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s41", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s42", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s43", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s44", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s45", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s46", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s47", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s48", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s49", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s50", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s51", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s52", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s53", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s54", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s55", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s56", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s57", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s58", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s59", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s60", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s61", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s62", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s63", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s64", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s65", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s66", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s67", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s68: Jump to Prayer board section to focus element below Weekly breakdown", async () => {
    await page.getByRole("link", { name: "Prayer board", exact: true }).click();
  });
  await test.step("s69: Focus Copy button below Group journey", async () => {
    await page.getByTestId("copy-button").click();
  });
  await test.step("s70", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s71: Expand Weekly breakdown with keyboard", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s72", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Prayers posted", { exact: true }).nth(12)).toBeVisible(); // s72-visible-1
    await expect(page.getByText("Thank you - my job interview went well!", { exact: true }).nth(0)).toBeVisible(); // s72-visible-2
    await expect(page.getByText("Seen", { exact: true }).filter({ visible: true })).toHaveCount(0); // s72-notVisible-3
  });
  await test.step("s73", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s74: Inspect Weekly tools and group pulse section for Reach out action", async () => {
    await page.getByRole("link", { name: "Weekly tools & group pulse", exact: true }).click();
  });
  await test.step("s75", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s76", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s77", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s78", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s79", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s80", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s81", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s82", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s83", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s84", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    // Known bug s84-targetSize-1: this check was false when the path was recorded.
    await knownBug("s84-targetSize-1", async () => {
      await expect.poll(() => problems(page.getByRole("link", { name: "Privacy notice", exact: true }), targetSize), { timeout: 2000 }).toEqual([]);
    });
  });
  await test.step("s85", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s86", async () => {
    await page.goto("/leader/care/group-demo");
    await expect(page.getByText("Prayer alerts", { exact: true })).toBeVisible(); // s86-visible-1
    await expect(page.getByText("A prayer needs follow-up", { exact: true }).nth(0)).toBeVisible(); // s86-visible-2
    await expect(page.getByText("Viewed", { exact: true }).filter({ visible: true })).toHaveCount(0); // s86-notVisible-3
    await expect(page.getByText("Seen", { exact: true }).filter({ visible: true })).toHaveCount(0); // s86-notVisible-4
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
