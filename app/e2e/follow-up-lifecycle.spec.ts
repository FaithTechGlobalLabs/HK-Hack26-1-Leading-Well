import { expect, test } from "@playwright/test";

test("leader follow-up lifecycle: open -> contacted -> done -> open with status trail", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();

  const title = `e2e lifecycle follow-up ${Date.now()}`;
  const form = page.getByTestId("leader-follow-up-form");
  await form.locator('input[name="title"]').fill(title);
  await form.locator('input[name="due_at"]').fill("2026-12-31");
  await form.locator('input[name="share_with_pastor"]').check();
  await form.getByRole("button", { name: "Add" }).click();

  const row = page.locator('[data-testid^="follow-up-row-"]').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  const rowTestId = await row.getAttribute("data-testid");
  expect(rowTestId).toContain("follow-up-row-");
  const id = rowTestId!.replace("follow-up-row-", "");

  const status = page.getByTestId(`follow-up-status-${id}`);
  const actions = page.getByTestId(`follow-up-actions-${id}`);
  const trail = page.getByTestId(`follow-up-trail-${id}`);

  await expect(status).toHaveText("Open");
  await expect(actions.getByRole("button")).toHaveText(["Mark contacted", "Mark done"]);
  await expect(trail).toHaveCount(0);

  await page.getByTestId(`follow-up-mark-contacted-${id}`).click();
  await expect(status).toHaveText("Contacted");
  await expect(actions.getByRole("button")).toHaveText(["Mark done", "Reopen"]);
  await expect(trail.locator("li")).toHaveCount(1);
  await expect(trail.locator("li").nth(0)).toContainText("Contacted");
  await expect(trail.locator("li").nth(0)).toContainText("Leader Demo (Leader)");
  await expect(trail.locator("li").nth(0)).toContainText(/\d{1,2}:\d{2}/);

  await page.getByTestId(`follow-up-mark-done-${id}`).click();
  await expect(status).toHaveText("Done");
  await expect(actions.getByRole("button")).toHaveText(["Reopen"]);
  await expect(trail.locator("li")).toHaveCount(2);
  await expect(trail.locator("li").nth(1)).toContainText("Done");

  await page.reload();
  await expect(row).toBeVisible();
  await expect(page.getByTestId(`follow-up-status-${id}`)).toHaveText("Done");
  await expect(page.getByTestId(`follow-up-trail-${id}`).locator("li")).toHaveCount(2);

  await page.getByTestId(`follow-up-reopen-${id}`).click();
  await expect(page.getByTestId(`follow-up-status-${id}`)).toHaveText("Open");
  const reopenedTrail = page.getByTestId(`follow-up-trail-${id}`);
  await expect(reopenedTrail.locator("li")).toHaveCount(3);
  await expect(reopenedTrail.locator("li").nth(2)).toContainText("Open");
});

test("pastor group care follow-up lifecycle: open -> contacted -> done -> open with status trail", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
  }
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  const followUpsCard = page.getByTestId("pastor-follow-ups");
  await expect(followUpsCard).toBeVisible();

  const title = `PastorCare lifecycle ${Date.now()}`;
  const form = followUpsCard.getByTestId("pastor-follow-up-form");
  await form.locator('input[name="title"]').fill(title);
  await form.locator('input[name="due_at"]').fill("2026-12-31");
  await expect(form.locator('input[name="share_with_pastor"]')).toBeChecked();
  await form.getByRole("button", { name: "Add" }).click();

  const row = followUpsCard.locator('[data-testid^="follow-up-row-"]').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  const rowTestId = await row.getAttribute("data-testid");
  expect(rowTestId).toContain("follow-up-row-");
  const id = rowTestId!.replace("follow-up-row-", "");

  const status = page.getByTestId(`follow-up-status-${id}`);
  const actions = page.getByTestId(`follow-up-actions-${id}`);
  const trail = page.getByTestId(`follow-up-trail-${id}`);

  await expect(status).toHaveText("Open");
  await expect(actions.getByRole("button")).toHaveText(["Mark contacted", "Mark done"]);
  await expect(trail).toHaveCount(0);

  await page.getByTestId(`follow-up-mark-contacted-${id}`).click();
  await expect(status).toHaveText("Contacted");
  await expect(actions.getByRole("button")).toHaveText(["Mark done", "Reopen"]);
  await expect(trail.locator("li")).toHaveCount(1);
  await expect(trail.locator("li").nth(0)).toContainText("Contacted");
  await expect(trail.locator("li").nth(0)).toContainText("Pastor Demo (Pastor)");
  await expect(trail.locator("li").nth(0)).toContainText(/\d{1,2}:\d{2}/);

  const timeline = page.getByTestId("pastor-timeline");
  const timelineItem = timeline.locator("li").filter({ hasText: title });
  await expect(timelineItem).toHaveCount(1);
  await expect(timelineItem).toContainText("Contacted");
  await expect(timeline.getByTestId(`follow-up-mark-contacted-${id}`)).toHaveCount(0);

  await page.getByTestId(`follow-up-mark-done-${id}`).click();
  await expect(status).toHaveText("Done");
  await expect(actions.getByRole("button")).toHaveText(["Reopen"]);
  await expect(trail.locator("li")).toHaveCount(2);
  await expect(trail.locator("li").nth(1)).toContainText("Done");

  await page.reload();
  await expect(row).toBeVisible();
  await expect(page.getByTestId(`follow-up-status-${id}`)).toHaveText("Done");
  await expect(page.getByTestId(`follow-up-trail-${id}`).locator("li")).toHaveCount(2);

  await page.getByTestId(`follow-up-reopen-${id}`).click();
  await expect(page.getByTestId(`follow-up-status-${id}`)).toHaveText("Open");
  const reopenedTrail = page.getByTestId(`follow-up-trail-${id}`);
  await expect(reopenedTrail.locator("li")).toHaveCount(3);
  await expect(reopenedTrail.locator("li").nth(2)).toContainText("Open");
});

test("pastor hub follow-up lifecycle: open -> contacted -> done with persisted trail", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
  }
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  const followUpsCard = page.getByTestId("pastor-follow-ups");
  const title = `Hub lifecycle ${Date.now()}`;
  const form = followUpsCard.getByTestId("pastor-follow-up-form");
  await form.locator('input[name="title"]').fill(title);
  await form.locator('input[name="due_at"]').fill("2026-12-31");
  await form.getByRole("button", { name: "Add" }).click();

  const row = followUpsCard.locator('[data-testid^="follow-up-row-"]').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  const rowTestId = await row.getAttribute("data-testid");
  expect(rowTestId).toContain("follow-up-row-");
  const id = rowTestId!.replace("follow-up-row-", "");

  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  const hubTimeline = page.getByTestId("hub-timeline");
  await expect(hubTimeline).toBeVisible();

  const hubRow = hubTimeline.locator(`[data-testid="follow-up-row-${id}"]`);
  await expect(hubRow).toBeVisible();
  await expect(hubRow).toContainText(title);
  await expect(hubTimeline.getByTestId(`follow-up-status-${id}`)).toHaveText("Open");
  await expect(hubTimeline.getByTestId(`follow-up-actions-${id}`)).toBeVisible();

  await hubTimeline.getByTestId(`follow-up-mark-contacted-${id}`).click();
  await expect(hubTimeline.getByTestId(`follow-up-status-${id}`)).toHaveText("Contacted");
  const trail = hubTimeline.getByTestId(`follow-up-trail-${id}`);
  await expect(trail.locator("li")).toHaveCount(1);
  await expect(trail.locator("li").nth(0)).toContainText("Contacted");
  await expect(trail.locator("li").nth(0)).toContainText("Pastor Demo (Pastor)");
  await expect(trail.locator("li").nth(0)).toContainText(/\d{1,2}:\d{2}/);

  await hubTimeline.getByTestId(`follow-up-mark-done-${id}`).click();
  await expect(hubTimeline.getByTestId(`follow-up-status-${id}`)).toHaveText("Done");
  await expect(hubTimeline.getByTestId(`follow-up-trail-${id}`).locator("li")).toHaveCount(2);

  await page.reload();
  await expect(page.getByTestId("hub-timeline").getByTestId(`follow-up-status-${id}`)).toHaveText("Done");
  await expect(page.getByTestId("hub-timeline").getByTestId(`follow-up-trail-${id}`).locator("li")).toHaveCount(2);
});
