// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-library-browse-and-shelves
// Trace hash: sha256:a4e7824fa0f1f8a89402afb6d5dbc0417e9e24c9edbd87b0960eb70db5f738ab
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
  await test.step("s2: Sign in as leader", async () => {
    await page.getByTestId("demo-leader").click();
  });
  await test.step("s3: Open Resource library in one click from My care groups", async () => {
    await page.getByTestId("leader-resources-entry").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader\/resources(#.*)?$/); // s3-url-1
    await expect(page.getByTestId("resource-link-bp-theme-blessing-and-curse")).toBeVisible(); // s3-visible-2
    await expect(page.getByTestId("resource-link-bp-word-study-character-of-god-series")).toBeVisible(); // s3-visible-3
    await expect(page.getByTestId("resource-link-bp-theme-covenants")).toBeVisible(); // s3-visible-4
  });
  await test.step("s4: Filter to the Rest and peace shelf", async () => {
    await page.getByTestId("resource-shelf-filter-restPeace").click();
    await expect(page.getByText("15 resources", { exact: true })).toBeVisible(); // s4-visible-1
    await expect(page.getByTestId("resource-link-bp-theme-sabbath-video")).toBeVisible(); // s4-visible-2
    await expect(page.getByTestId("resource-link-rn-peaceful-caregiver")).toBeVisible(); // s4-visible-3
    await expect(page.getByText("Blessing and Curse", { exact: true }).filter({ visible: true })).toHaveCount(0); // s4-notVisible-4
  });
  await test.step("s5: Browse all items in Rest and peace shelf", async () => {
    await page.getByTestId("resource-shelf-browse-all-restPeace").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/leader\/resources\?browse=1&shelf=restPeace(#.*)?$/); // s5-url-1
    await expect(page.getByText("15 resources", { exact: true })).toBeVisible(); // s5-visible-2
  });
  await test.step("s6: Check Prayer together shelf renders its own items", async () => {
    await page.getByTestId("resource-shelf-filter-prayer").click();
    await expect(page.getByText("12 resources", { exact: true })).toBeVisible(); // s6-visible-1
    await expect(page.getByTestId("resource-link-rn-anxious-for-nothing")).toBeVisible(); // s6-visible-2
    await expect(page.getByTestId("resource-link-rn-countering-anxiety")).toBeVisible(); // s6-visible-3
  });
});
