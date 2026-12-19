import { expect, test, type Page } from "@playwright/test";

const SURVEY_STEPS = 7;

async function assertCheckboxTargets(page: Page, scope = "body") {
  const boxes = page.locator(`${scope} input[type="checkbox"]`);
  const count = await boxes.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const box = boxes.nth(i);
    await box.scrollIntoViewIfNeeded();
    const bb = await box.boundingBox();
    expect(bb).not.toBeNull();
    expect(bb!.width).toBeGreaterThanOrEqual(24);
    expect(bb!.height).toBeGreaterThanOrEqual(24);
  }
}

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

test("checkbox targets are at least 24x24 on member, survey and staff forms", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  // Member care link: prayer and check-in forms.
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  await assertCheckboxTargets(page, '[data-testid="member-prayer-form"]');
  await assertCheckboxTargets(page, '[data-testid="member-pulse-form"]');
  const prayerSubmit = page.getByTestId("prayer-submit");
  await expect(prayerSubmit).toBeDisabled();
  await page.getByTestId("prayer-text").fill("Please pray for my exam stress.");
  await expect(prayerSubmit).toBeDisabled();
  await page.getByTestId("prayer-consent").check();
  await expect(prayerSubmit).toBeEnabled();

  // Survey step F share-name checkbox.
  await page.goto("/s/demo");
  await expect(page.getByTestId("survey-intro")).toBeVisible();
  await page.getByTestId("survey-next").click();
  const answers = ["opt-b1_big_story-2", "opt-emo-anxiety-4", "opt-emo-tiredness-3"];
  for (let step = 0; step < SURVEY_STEPS - 1; step++) {
    for (const id of answers) {
      const opt = page.getByTestId(id);
      if (await opt.isVisible()) await opt.click();
    }
    await page.getByTestId("survey-next").click();
  }
  await expect(page.getByTestId("share-name")).toBeVisible();
  await assertCheckboxTargets(page);

  // Leader landing and leader group care.
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await acceptConsentIfShown(page);
  await page.getByTestId("group-card").first().waitFor();
  await assertCheckboxTargets(page);

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  await assertCheckboxTargets(page);

  // Pastor group care and resource tag review.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-care-brief")).toBeVisible();
  await assertCheckboxTargets(page);

  await page.goto("/pastor/resources/bp-overview-old-testament-tanak");
  await expect(page.getByTestId("tag-review")).toBeVisible();
  await assertCheckboxTargets(page);
});
