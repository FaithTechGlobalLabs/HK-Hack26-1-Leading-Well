// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-member-prayer-board
// Trace hash: sha256:3cdba577c8e3242ee02c836362c9e51db628342fcabc67790117877c6cd3c102
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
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

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Open the demo care link as a member", async () => {
    await page.goto("/care/demo-care");
  });
  await test.step("s3", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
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
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s11: Reload the member page to check seen counts do not double count", async () => {
    await page.goto("/care/demo-care");
  });
  await test.step("s12", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s13", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s14", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s15", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s16", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s17", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s18", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s19", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s20", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s21", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("6 members saw this", { exact: true })).toBeVisible(); // s21-visible-1
  });
  await test.step("s22: Tap the prayer reaction to say I prayed", async () => {
    await page.getByTestId("pray-button").nth(2).click();
  });
  await test.step("s23: Untoggle the prayer reaction", async () => {
    await page.getByRole("button", { name: "Remove your prayer", exact: true }).click();
  });
  await test.step("s24", async () => {
    await page.goto("/care/demo-care");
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
    await page.keyboard.press("Enter");
  });
  await test.step("s37", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Share a prayer request", { exact: true })).toBeVisible(); // s37-visible-1
    await expect(page.getByText("We collect survey answers, check-ins, prayer requests, care notes, follow-ups and records that link data, which you or your church team enter, plus the consent version and time you accepted it. An anonymous browser reference stored on this device supports prayer reactions and seen counts without identifying you.", { exact: true })).toBeVisible(); // s37-visible-2
  });
  await test.step("s38", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s39", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s40", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s41", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s42", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s43", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s44", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s45: Say I prayed for this request", async () => {
    await page.getByTestId("pray-button").nth(0).click();
    // Known bug s45-visible-1: this check was false when the path was recorded.
    await knownBug("s45-visible-1", async () => {
      await expect(page.getByText("8 members saw this", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s46", async () => {
    await page.goto("/care/demo-care");
  });
  await test.step("s47", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s48", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s49", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s50", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s51", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s52", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s53", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s54: Toggle reaction off to see if seen counts increment again", async () => {
    await page.getByRole("button", { name: "Remove your prayer", exact: true }).click();
  });
  await test.step("s55", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
});
