// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-whatsapp-tom-pastor-hub-390-unconfigured
// Trace hash: sha256:4d48c1dfbaedc9c4e7b9c3388b0675445a152ada9bab4b9423e4393fc1edd551
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone 14"],
  defaultBrowserType: "chromium",
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3322",
});

test("tom: Check pastor hub WhatsApp card on 390px phone", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Sign in as pastor on unconfigured 3322", async () => {
    await page.getByTestId("demo-pastor").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s2-url-1
  });
  await test.step("s3: Open pastor hub to find WhatsApp card and CSV connectors", async () => {
    await page.goto("/pastor/hub");
  });
  await test.step("s4: Scroll to data sources connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s5: Scroll to data sources connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s6: Find WhatsApp connector card on pastor hub", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s7: See rest of WhatsApp card and planned connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s8: Review full connector list including planned connectors", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s9: Check connectors above Care notes", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s10: Find planned connectors near top of Data sources", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s11: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s12: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s13: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s14: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s15: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s16: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s17: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s18: Search page for planned connectors Google Sheets and church management", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s19: Reset pastor hub scroll to top", async () => {
    await page.goto("/pastor/hub");
  });
  await test.step("s20: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s21: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s22: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s23: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s24: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s25: Reach planned connectors at 2388px", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Google Sheets", { exact: true })).toBeVisible(); // s25-visible-1
    await expect(page.getByText("Google Sheets", { exact: true })).toBeVisible(); // s25-visible-2
    await expect(page.getByText("Church management", { exact: true })).toBeVisible(); // s25-visible-3
    await expect(page.getByText("Not configured in this environment", { exact: true })).toBeVisible(); // s25-visible-4
  });
  await test.step("s26: Back to CSV connector cards", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s27: Back to CSV connector cards", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s28: Back to CSV connector cards", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s29: Back to CSV connector cards", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s30: Back to CSV connector cards", async () => {
    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s31: Reveal Events CSV connector button", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s32: Verify CSV connector cards still switch the CSV import form", async () => {
    await page.getByRole("button", { name: "Events Services, workshops, classes and group meetings.", exact: true }).click();
  });
});
