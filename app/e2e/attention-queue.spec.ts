import { expect, test } from "@playwright/test";

test("pastor care overview shows a ranked attention queue with safe items and links", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();

  const queue = page.getByTestId("attention-queue");
  await expect(queue).toBeVisible();

  const groupItem = page.getByTestId("attention-item-group-group-demo");
  await expect(groupItem).toBeVisible();
  await expect(groupItem).toContainText("Tuesday Night Care Group");
  await expect(groupItem).toContainText("Crisis flags");
  await expect(page.getByTestId("attention-link-group-group-demo")).toHaveAttribute("href", "/pastor/care/group-demo");

  const supportItem = page.getByTestId("attention-item-support-ev-support-1");
  await expect(supportItem).toBeVisible();
  await expect(supportItem).toContainText("Leader Demo requested support");
  await expect(supportItem).not.toContainText("I feel under-equipped");
  await expect(page.getByTestId("attention-link-support-ev-support-1")).toHaveAttribute(
    "href",
    "/pastor/care/group-demo",
  );

  const followUpItem = page.getByTestId("attention-item-follow-up-ev-followup-1");
  await expect(followUpItem).toBeVisible();
  await expect(followUpItem).toContainText("Check in with Ben after two missed meetings");
  await expect(followUpItem).toContainText("Crisis");
  await expect(followUpItem).toContainText("overdue");
  await expect(page.getByTestId("attention-link-follow-up-ev-followup-1")).toHaveAttribute(
    "href",
    "/pastor/care/group-demo",
  );

  await expect(queue).not.toContainText(/wrestling with doubt/i);
  await expect(queue).not.toContainText(/Some days I feel hopeless/i);

  // Existing overview sections and test ids remain intact.
  await expect(page.getByTestId("group-brief").first()).toBeVisible();
  await expect(page.getByTestId("support-requests")).toBeVisible();
  await expect(page.getByTestId("pastor-prayers")).toBeVisible();
});
