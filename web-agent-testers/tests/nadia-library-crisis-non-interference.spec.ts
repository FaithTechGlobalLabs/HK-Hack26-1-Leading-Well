// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-library-crisis-non-interference
// Trace hash: sha256:d390d1909e284b1fb047a86268f6ac9f2f56f135790d5b51c862c9694106a197
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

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

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2", async () => {
    await page.goto("/care/demo-care");
    await expect(page.getByRole("link", { name: "2389 2222 The Samaritan Befrienders Hong Kong (24h)", exact: true })).toBeVisible(); // s2-visible-1
    await expect(page.getByRole("link", { name: "2896 0000 The Samaritans Hong Kong (24h, multilingual)", exact: true })).toBeVisible(); // s2-visible-2
    await expect(page.getByRole("link", { name: "2382 0000 Suicide Prevention Services (24h)", exact: true })).toBeVisible(); // s2-visible-3
    await expect(page.getByRole("link", { name: "999 Emergency services", exact: true })).toBeVisible(); // s2-visible-4
    await expect(page.getByText("Curated shelves", { exact: true }).filter({ visible: true })).toHaveCount(0); // s2-notVisible-5
  });
  await test.step("s3", async () => {
    await page.goto("/");
  });
  await test.step("s4", async () => {
    await page.getByTestId("demo-leader").click();
  });
  await test.step("s5", async () => {
    await page.goto("/leader/care/group-demo");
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
  await test.step("s11", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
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
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s16", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
    // Known bug s16-visible-1: this check was false when the path was recorded.
    await knownBug("s16-visible-1", async () => {
      await expect(page.getByText("2389 2222", { exact: true })).toBeVisible({ timeout: 2000 });
    });
    await expect(page.getByText("Curated shelves", { exact: true }).filter({ visible: true })).toHaveCount(0); // s16-notVisible-2
  });
});
