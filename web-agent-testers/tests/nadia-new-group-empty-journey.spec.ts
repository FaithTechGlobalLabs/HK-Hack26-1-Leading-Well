// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-new-group-empty-journey
// Trace hash: sha256:3f4315df8424eabdc12cd7b42c647653bef41845ecc828c1d2364d605ad7a0fb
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
    await page.getByRole("textbox", { name: "Group name", exact: true }).fill("Wednesday Prayer Circle");
  });
  await test.step("s7", async () => {
    await page.getByRole("button", { name: "Create group", exact: true }).click();
  });
  await test.step("s8", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s9", async () => {
    await page.getByTestId("open-care-hub").nth(1).click();
  });
  await test.step("s10", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("No group activity in the last 12 weeks yet.", { exact: true })).toBeVisible(); // s10-visible-1
    await expect(page.getByText("No care link is set up for this group yet.", { exact: true })).toBeVisible(); // s10-visible-2
  });
  await test.step("s11", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s12", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s13", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s14", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s15", async () => {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
  });
  await test.step("s16", async () => {
    await page.getByTestId("demo-pastor").click();
  });
  await test.step("s17", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s18", async () => {
    await page.getByTestId("attention-link-group-b0a15d51-a4fd-4fd1-8644-79bf6dc6730c").click();
  });
  await test.step("s19", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("No group activity in the last 12 weeks yet.", { exact: true })).toBeVisible(); // s19-visible-1
    await expect(page.getByText("Not enough check-ins (0)", { exact: true }).nth(0)).toBeVisible(); // s19-visible-2
  });
});
