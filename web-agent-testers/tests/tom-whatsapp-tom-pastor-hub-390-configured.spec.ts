// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-whatsapp-tom-pastor-hub-390-configured
// Trace hash: sha256:4731d3710b1f02296e5e42915368d2726d23be14238a42f11fb9acfc8547d7a3
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone 14"],
  defaultBrowserType: "chromium",
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3324",
});

test("tom: Check configured pastor hub WhatsApp card on 390px phone", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as pastor on configured 3324", async () => {
    await page.getByTestId("demo-pastor").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s2-url-1
  });
  await test.step("s3: Open pastor hub on configured 3324", async () => {
    await page.goto("/pastor/hub");
  });
  await test.step("s4: Scroll to WhatsApp hub card", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5: Scroll to WhatsApp hub card", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6: Scroll to WhatsApp hub card", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByTestId("whatsapp-hub-status")).toBeVisible(); // s6-visible-1
  });
  await test.step("s7: Check planned connectors below configured WhatsApp card", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8: Scroll toward planned connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s9: Reach planned connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Google Sheets", { exact: true })).toBeVisible(); // s9-visible-1
    await expect(page.getByText("Church management", { exact: true })).toBeVisible(); // s9-visible-2
  });
});
