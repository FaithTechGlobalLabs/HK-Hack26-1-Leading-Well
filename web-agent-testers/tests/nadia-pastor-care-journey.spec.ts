// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-pastor-care-journey
// Trace hash: sha256:ee82e1a59682ea0c8e695a682f5be1940cd47c878648091902352b87644dadac
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2", async () => {
    await page.getByTestId("demo-pastor").click();
  });
  await test.step("s3", async () => {
    await page.getByTestId("consent-accept").click();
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
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s9", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Please pray for my family relationships.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s9-notVisible-1
    await expect(page.getByText("I'm wrestling with doubt and finding it hard to pray.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s9-notVisible-2
    await expect(page.getByText("Please pray for my mother who is in hospital. I feel alone in this.", { exact: true })).toBeVisible(); // s9-visible-3
  });
  await test.step("s10", async () => {
    await page.getByTestId("attention-link-group-group-demo").click();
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
    await expect(page.getByText("Please pray for my family relationships.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s15-notVisible-1
    await expect(page.getByText("I'm wrestling with doubt and finding it hard to pray.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s15-notVisible-2
    await expect(page.getByText("Thank you - my job interview went well!", { exact: true }).filter({ visible: true })).toHaveCount(0); // s15-notVisible-3
    await expect(page.getByText("No answered prayers in the last 12 weeks.", { exact: true })).toBeVisible(); // s15-visible-4
  });
  await test.step("s16", async () => {
    await page.goto("/pastor/care");
  });
  await test.step("s17", async () => {
    await page.getByTestId("attention-link-group-group-demo-2").click();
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
    await page.goto("/");
  });
  await test.step("s22", async () => {
    await page.getByTestId("demo-operator").click();
  });
  await test.step("s23", async () => {
    await page.goto("/leader");
  });
  await test.step("s24", async () => {
    await page.goto("/pastor/hub");
  });
  await test.step("s25", async () => {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
  });
});
