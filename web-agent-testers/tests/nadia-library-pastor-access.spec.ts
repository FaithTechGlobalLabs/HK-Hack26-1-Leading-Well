// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-library-pastor-access
// Trace hash: sha256:e3197b788199b7369d934ff3b23cf3a432779a301d6c8bbe3930806e75538671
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
  await test.step("s2: Sign in as pastor to check resource library access and catalog boundary", async () => {
    await page.getByTestId("demo-pastor").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s2-url-1
  });
  await test.step("s3", async () => {
    await page.goto("/leader/resources");
  });
  await test.step("s4: Check Back link from resource library for a pastor returns to pastor care", async () => {
    await page.getByRole("link", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s4-url-1
  });
  await test.step("s5: Check Catalog link goes to separate /pastor management page", async () => {
    await page.getByRole("link", { name: "Catalog", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor(#.*)?$/); // s5-url-1
    await expect(page.getByText("Study catalog", { exact: true })).toBeVisible(); // s5-visible-2
  });
});
