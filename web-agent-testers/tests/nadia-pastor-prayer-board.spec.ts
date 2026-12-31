// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-pastor-prayer-board
// Trace hash: sha256:5bfbfabcf460c2b097179fe3c28a5e7e29723800b4f14ded84f89dfa5084f977
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3310",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as a pastor to check prayer rows, attention queue, and Group journey", async () => {
    await page.getByTestId("demo-pastor").click();
  });
  await test.step("s3", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s4", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Prayers shared with you", { exact: true })).toBeVisible(); // s4-visible-1
    await expect(page.getByText("Seen", { exact: true }).filter({ visible: true })).toHaveCount(0); // s4-notVisible-2
    await expect(page.getByText("Concern", { exact: true }).filter({ visible: true })).toHaveCount(0); // s4-notVisible-3
    await expect(page.getByText("Pray ·", { exact: true }).filter({ visible: true })).toHaveCount(0); // s4-notVisible-4
  });
  await test.step("s5", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s6-visible-1
    await expect(page.getByText("No active warning signals", { exact: true })).toBeVisible(); // s6-visible-2
  });
  await test.step("s7: Open Tuesday Night group care page as pastor to check Group journey", async () => {
    await page.getByTestId("attention-link-group-group-demo").click();
  });
  await test.step("s8: Jump to pastor Group journey section", async () => {
    await page.getByRole("link", { name: "Group journey", exact: true }).click();
  });
  await test.step("s9", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s10", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Shared with you", { exact: true }).nth(1)).toBeVisible(); // s10-visible-1
    await expect(page.getByText("Viewed", { exact: true }).filter({ visible: true })).toHaveCount(0); // s10-notVisible-2
    await expect(page.getByText("Seen", { exact: true }).filter({ visible: true })).toHaveCount(0); // s10-notVisible-3
  });
  await test.step("s11", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Group journey", { exact: true }).nth(0)).toBeVisible(); // s11-visible-1
    await expect(page.getByText("No answered prayers to show in the last 12 weeks.", { exact: true })).toBeVisible(); // s11-visible-2
  });
});
