// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-pastor-care-overview
// Trace hash: sha256:63be5d295c900f4b620ab26dadb5c3d5eec13e92fa5391998a889c99e2e961d4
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
    await page.getByTestId("demo-pastor").click();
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
    await expect(page.getByText("Please pray for my mother who is in hospital. I feel alone in this.", { exact: true })).toBeVisible(); // s7-visible-1
    await expect(page.getByText("Please pray for my family relationships.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s7-notVisible-2
    await expect(page.getByText("I'm wrestling with doubt and finding it hard to pray.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s7-notVisible-3
    await expect(page.getByText("Watch prayers: 1", { exact: true })).toBeVisible(); // s7-visible-4
    await expect(page.getByText("Concern prayers: 2", { exact: true })).toBeVisible(); // s7-visible-5
    await expect(page.getByText("Crisis prayers: 0", { exact: true }).nth(0)).toBeVisible(); // s7-visible-6
    await expect(page.getByText("Safety concern", { exact: true }).nth(0)).toBeVisible(); // s7-visible-7
    await expect(page.getByText("Overdue follow-up", { exact: true })).toBeVisible(); // s7-visible-8
  });
  await test.step("s8", async () => {
    await page.goto("/pastor/care/group-demo");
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
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s16", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s17", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Please pray for my mother who is in hospital. I feel alone in this.", { exact: true })).toBeVisible(); // s17-visible-1
    await expect(page.getByText("Weekly averages are hidden when fewer than 3 check-ins were received.", { exact: true })).toBeVisible(); // s17-visible-2
    await expect(page.getByText("No answered prayers in the last 12 weeks.", { exact: true })).toBeVisible(); // s17-visible-3
    await expect(page.getByText("Grief & loss 3 · Anxiety & worry 2 · Loneliness 2 · Rest, tiredness & burnout 2", { exact: true })).toBeVisible(); // s17-visible-4
    await expect(page.getByText("Please pray for my family relationships.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s17-notVisible-5
    await expect(page.getByText("I'm wrestling with doubt and finding it hard to pray.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s17-notVisible-6
    await expect(page.getByText("Thank you - my job interview went well!", { exact: true }).filter({ visible: true })).toHaveCount(0); // s17-notVisible-7
    await expect(page.getByText("Concern", { exact: true }).nth(1)).toBeVisible(); // s17-visible-8
  });
});
