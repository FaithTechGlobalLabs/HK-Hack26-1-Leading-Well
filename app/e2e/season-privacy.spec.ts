import { expect, test } from "@playwright/test";

const SURVEY_STEPS = 6;

test("leader season results show aggregates only, never member names or comments", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader/);

  // Seeded season: names from members who opted in must not render.
  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  const seeded = await page.locator("body").innerText();
  expect(seeded).not.toContain("Ka Yan");
  expect(seeded).not.toContain("Grace");
  expect(seeded).not.toContain("Ben");

  // New season keeps isolation from the seeded season's response count.
  await page.goto("/leader");
  await page.locator("#season-group-demo").fill("Privacy Season");
  await page.locator("form:has(#season-group-demo) button[type=submit]").click();
  await page.waitForURL(/\/leader\/seasons\/[^/]+$/);
  await page.getByRole("button", { name: "Open survey" }).click();
  await page.getByRole("button", { name: "Close survey" }).waitFor();
  const surveyUrl = (await page.getByTestId("survey-url").innerText()).trim();
  const token = surveyUrl.split("/s/")[1];

  const member = await context.newPage();
  await member.goto(`/s/${token}`);
  await expect(member.getByTestId("survey-intro")).toBeVisible();
  await member.getByTestId("survey-next").click();
  for (let step = 0; step < SURVEY_STEPS; step++) {
    for (const id of ["opt-b1_big_story-2", "opt-emo-anxiety-4", "opt-emo-tiredness-3"]) {
      const opt = member.getByTestId(id);
      if (await opt.isVisible()) await opt.click();
    }
    await member.getByTestId("survey-next").click();
  }
  await member.getByTestId("free-text").fill("Peter Chan will lead next week");
  await member.getByTestId("share-name").check();
  await member.locator("#displayName").fill("Peter Chan");
  await member.getByTestId("survey-submit").click();
  await expect(member.getByTestId("survey-thanks")).toBeVisible();
  await member.close();

  await page.reload();
  await expect(page.getByTestId("aggregate-note")).toContainText("summarised without names");
  await expect(page.getByTestId("response-count")).toContainText("1");
  const body = await page.locator("body").innerText();
  expect(body).not.toContain("Peter Chan");
  expect(body).not.toContain("will lead next week");
});
