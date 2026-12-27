// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-pastor-attention-queue
// Trace hash: sha256:f7fdf1916ac3cbff64bad30c90ebd419ef7f0b4e9ea422f83e7dd1a0c1fb1d64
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
  await test.step("s2: Open the pastor view to check the group care attention queue", async () => {
    await page.getByTestId("demo-pastor").click();
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s2-visible-1
    await expect(page.getByText("Groups and shared follow-ups across your church, ranked by urgency with a deterministic reason for each item.", { exact: true })).toBeVisible(); // s2-visible-2
    await expect(page.getByText("Tuesday Night Care Group", { exact: true }).nth(0)).toBeVisible(); // s2-visible-3
    await expect(page.getByText("Safety concern", { exact: true }).nth(0)).toBeVisible(); // s2-visible-4
    await expect(page.getByText("Overdue follow-up", { exact: true })).toBeVisible(); // s2-visible-5
  });
  await test.step("s3", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s4", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s7: Open the first queue item to check its group care page", async () => {
    await page.getByTestId("attention-link-group-group-demo").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care\/group-demo(#.*)?$/); // s7-url-1
    await expect(page.getByText("Group care brief", { exact: true })).toBeVisible(); // s7-visible-2
    await expect(page.getByText("Tuesday Night Care Group", { exact: true }).nth(0)).toBeVisible(); // s7-visible-3
  });
  await test.step("s8: Go back to the care overview and the attention queue", async () => {
    await page.getByRole("link", { name: "← Care overview", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s8-url-1
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s8-visible-2
  });
});
