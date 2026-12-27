// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-queue-to-group
// Trace hash: sha256:ce4c0b440bd6aa34eefba738d255726900e00849ce24e542a832d81d1c187ce9
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://localhost:3218",
});

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Continue as a pastor", async () => {
    await page.getByTestId("demo-pastor").click();
  });
  await test.step("s3: Scroll to the queue", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s3-visible-1
  });
  await test.step("s4: Open Tuesday Night Care Group from the attention queue", async () => {
    await page.getByTestId("attention-link-group-group-demo").click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care\/group-demo(#.*)?$/); // s4-url-1
    await expect(page.getByText("Tuesday Night Care Group", { exact: true }).nth(0)).toBeVisible(); // s4-visible-2
    await expect(page.getByText("Group care brief", { exact: true })).toBeVisible(); // s4-visible-3
    await expect(page.getByText("Leader Demo", { exact: true }).nth(0)).toBeVisible(); // s4-visible-4
  });
  await test.step("s5: Go back to the attention queue", async () => {
    await page.goBack();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/pastor\/care(#.*)?$/); // s5-url-1
    await expect(page.getByText("Attention queue", { exact: true })).toBeVisible(); // s5-visible-2
  });
});
