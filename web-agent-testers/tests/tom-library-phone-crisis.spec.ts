// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-library-phone-crisis
// Trace hash: sha256:0ac18f037174e8c159a3ea2288074b91cb966394f05a6872c1e11574229269a6
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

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

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Continue as a leader for the group care path", async () => {
    await page.getByTestId("demo-leader").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader(#.*)?$/); // s2-url-1
  });
  await test.step("s3", async () => {
    await page.goto("/leader/care/group-demo");
  });
  await test.step("s4: Tap the group secondary Resources link to confirm it opens the library filtered for this group", async () => {
    await page.getByRole("link", { name: "Resources", exact: true }).click();
  });
  await test.step("s5", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Allowed teaching resources from your church catalog.", { exact: true })).toBeVisible(); // s5-visible-1
  });
  await test.step("s6: Verify Browse resource library from group resources section", async () => {
    await page.getByTestId("leader-resources-entry-group-demo").click();
  });
  await test.step("s7", async () => {
    await page.goto("/leader/care/group-demo");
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
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s14", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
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
  });
  await test.step("s17", async () => {
    await page.goto("/care/demo-care");
    await expect(page.getByText("These Hong Kong support lines are free and confidential.", { exact: true })).toBeVisible(); // s17-visible-1
    await expect(page.getByRole("link", { name: "2896 0000 The Samaritans Hong Kong (24h, multilingual)", exact: true })).toBeVisible(); // s17-visible-2
  });
  await test.step("s18: Check mobile menu nav links on member care page", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
  await test.step("s19: Close mobile menu", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
});
