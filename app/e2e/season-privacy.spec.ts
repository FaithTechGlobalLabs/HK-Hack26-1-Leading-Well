import { expect, test } from "@playwright/test";

const SURVEY_STEPS = 6;

test("leader season results show aggregates only, never member names or comments", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  await page.goto("/s/demo");
  await expect(page.getByTestId("survey-intro")).toBeVisible();
  await page.getByTestId("survey-next").click();
  for (let step = 0; step < SURVEY_STEPS; step++) {
    for (const id of ["opt-b1_big_story-2", "opt-emo-anxiety-4", "opt-emo-tiredness-3"]) {
      const opt = page.getByTestId(id);
      if (await opt.isVisible()) await opt.click();
    }
    await page.getByTestId("survey-next").click();
  }
  await page.getByTestId("free-text").fill("Peter Chan will lead next week");
  await page.getByTestId("share-name").check();
  await page.locator("#displayName").fill("Peter Chan");
  await page.getByTestId("survey-submit").click();
  await expect(page.getByTestId("survey-thanks")).toBeVisible();

  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader/);
  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  await expect(page.getByTestId("aggregate-note")).toContainText("summarised without names");
  const body = await page.locator("body").innerText();
  expect(body).not.toContain("Peter Chan");
  expect(body).not.toContain("will lead next week");
  expect(body).not.toContain("Ka Yan");
  expect(body).not.toContain("Grace");
  expect(body).not.toContain("Ben");
});
