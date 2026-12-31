// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-member-prayer-board
// Trace hash: sha256:cd5fe1dce77018f6d7153b0b91d8cc144564f3b0f09e244a9e60196fcfc0fab1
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
  await test.step("s2: Open the member care link to check the prayer board as a member", async () => {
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
  await test.step("s6: Tap Pray on an open group prayer to confirm the count increments", async () => {
    await page.getByRole("button", { name: "Pray · 4", exact: true }).click();
    await expect(page.getByTestId("pray-button").nth(0)).toBeVisible(); // s6-visible-1
    await expect(page.getByText("Crisis", { exact: true }).filter({ visible: true })).toHaveCount(0); // s6-notVisible-2
    await expect(page.getByText("Concern", { exact: true }).filter({ visible: true })).toHaveCount(0); // s6-notVisible-3
    await expect(page.getByText("Seen", { exact: true }).filter({ visible: true })).toHaveCount(0); // s6-notVisible-4
  });
});
