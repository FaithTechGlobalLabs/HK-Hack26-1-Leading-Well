import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const enabled = process.env.BENCH_SCREENSHOTS === "1";
const prefix = process.env.BENCH_SCREENSHOT_PREFIX ?? "after";
const outDir = process.env.BENCH_SCREENSHOT_DIR ?? path.resolve(__dirname, "../docs/pilot/media");

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

test.skip(!enabled, "set BENCH_SCREENSHOTS=1 to capture benchmark screenshots");
test("capture benchmark screenshots", async ({ page, context }) => {
  fs.mkdirSync(outDir, { recursive: true });
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, `${prefix}-landing-1280.png`) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, `${prefix}-landing-390.png`) });
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  await page.screenshot({ path: path.join(outDir, `${prefix}-member-care-390.png`) });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await acceptConsentIfShown(page);
  await page.getByTestId("group-card").first().waitFor();
  await page.screenshot({ path: path.join(outDir, `${prefix}-leader-1280.png`) });
  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  await page.screenshot({ path: path.join(outDir, `${prefix}-leader-care-1280.png`) });

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  await page.goto("/pastor/care");
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  await page.screenshot({ path: path.join(outDir, `${prefix}-pastor-care-1280.png`) });
  await page.goto("/pastor/scorecard");
  await expect(page.getByTestId("pastor-scorecard-page")).toBeVisible();
  await page.screenshot({ path: path.join(outDir, `${prefix}-pastor-scorecard-1280.png`) });
});
