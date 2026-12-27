// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-queue-item-links
// Trace hash: sha256:bbcb095d0a383cbb59b099f372fea7d97cf1b1d54ebb190dfcb445c3d7e633ae
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://localhost:3218",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Open the pastor view to check the other attention queue links", async () => {
    await page.getByTestId("demo-pastor").click();
  });
  await test.step("s3: Follow the overdue follow-up item's link to its group care page", async () => {
    await page.getByTestId("attention-link-follow-up-ev-followup-1").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care\/group-demo(#.*)?$/); // s3-url-1
  });
  await test.step("s4: Go back to the queue", async () => {
    await page.getByRole("link", { name: "← Care overview", exact: true }).click();
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s4-visible-1
  });
  await test.step("s5: Follow the Friday Women's Group item's link to its group care page", async () => {
    await page.getByTestId("attention-link-group-group-demo-2").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care\/group-demo-2(#.*)?$/); // s5-url-1
    await expect(page.getByText("Friday Women's Group", { exact: true }).nth(0)).toBeVisible(); // s5-visible-2
  });
  await test.step("s6: Go back to the care overview", async () => {
    await page.getByRole("link", { name: "← Care overview", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s6-url-1
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s6-visible-2
  });
});
