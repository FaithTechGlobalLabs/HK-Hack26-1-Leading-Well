// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-leader-empty-group-journey
// Trace hash: sha256:ae9debd438b258ba8f1fe7bfc2dce70fb7fca1299f90710f98b33b16500130b6
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
});

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2", async () => {
    await page.getByTestId("demo-leader").click();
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
    await page.getByRole("textbox", { name: "Group name", exact: true }).fill("Arjun Empty Group");
  });
  await test.step("s10", async () => {
    await page.getByRole("button", { name: "Create group", exact: true }).click();
  });
  await test.step("s11", async () => {
    await page.getByTestId("open-care-hub").nth(2).click();
  });
  await test.step("s12", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("No group activity in the last 12 weeks yet.", { exact: true })).toBeVisible(); // s12-visible-1
    await expect(page.getByText("Hidden (too few)", { exact: true })).toBeVisible(); // s12-visible-2
    await expect(page.getByText("Week", { exact: true }).filter({ visible: true })).toHaveCount(0); // s12-notVisible-3
    await expect(page.getByText("Answered prayers", { exact: true }).filter({ visible: true })).toHaveCount(0); // s12-notVisible-4
  });
});
