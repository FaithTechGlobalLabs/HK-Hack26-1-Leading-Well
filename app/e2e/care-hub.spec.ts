import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("care hub: member care link, leader care, pastor warning and hub import", async ({ page, context }) => {
  const screenshots = process.env.E2E_SCREENSHOT_DIR ?? path.join(os.tmpdir(), "leading-well-e2e-screenshots");
  fs.mkdirSync(screenshots, { recursive: true });
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  // 1. Member care page: group-visible prayers only.
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  await expect(page.getByText("Please pray for my family relationships.")).toBeVisible();
  await expect(page.getByText(/wrestling with doubt/i)).toHaveCount(0);

  // 2. Member adds a prayer request.
  const prayerForm = page.getByTestId("member-prayer-form");
  await prayerForm.getByTestId("prayer-consent").check();
  await prayerForm.getByTestId("prayer-text").fill("Please pray for my exam stress.");
  await prayerForm.getByTestId("prayer-visibility").selectOption("group");
  await prayerForm.getByTestId("prayer-submit").click();
  await expect(prayerForm.getByTestId("prayer-result")).toBeVisible();
  await expect(page.getByTestId("member-prayer-list").getByText("Please pray for my exam stress.")).toBeVisible();

  // 3. Member submits a check-in.
  const pulseForm = page.getByTestId("member-pulse-form");
  await pulseForm.getByTestId("pulse-consent").check();
  await pulseForm.getByTestId("pulse-walk-2").click();
  await pulseForm.getByTestId("pulse-prayer-2").click();
  await pulseForm.getByTestId("pulse-fellowship-3").click();
  await pulseForm.getByTestId("pulse-peace-2").click();
  await pulseForm.getByTestId("pulse-note").fill("I feel anxious about work.");
  await pulseForm.getByTestId("pulse-submit").click();
  await expect(pulseForm.getByTestId("pulse-result")).toBeVisible();

  // 4. Crisis-first: prominent crisis resources appear before thanks copy.
  await pulseForm.getByTestId("pulse-note").fill("I don't want to live");
  await pulseForm.getByTestId("pulse-submit").click();
  await expect(page.getByTestId("crisis-resources")).toBeVisible();

  // 5. Leader landing shows the care snapshot and opens the care hub.
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("group-card").first().waitFor();
  }
  const groupCard = page.getByTestId("group-card").filter({ hasText: "Tuesday Night Care Group" });
  await expect(groupCard.getByTestId("severity-badge")).toContainText("Crisis");
  await groupCard.getByTestId("open-care-hub").click();
  await page.waitForURL(/\/leader\/care\/group-demo$/);
  await expect(page.getByTestId("member-share-link")).toContainText("/care/demo-care");
  await expect(page.getByTestId("care-brief")).toBeVisible();

  // 6. Leader check-in and support request.
  await page.getByTestId("pulse-walk-2").click();
  await page.getByTestId("pulse-prayer-3").click();
  await page.getByTestId("pulse-fellowship-3").click();
  await page.getByTestId("pulse-peace-2").click();
  await page.getByTestId("pulse-capacity-3").click();
  await page.getByTestId("pulse-note").fill("I need support this week.");
  await page.getByTestId("pulse-submit").click();
  await expect(page.getByTestId("pulse-result")).toBeVisible();
  await expect(page.getByText("I need support this week.").first()).toBeVisible();

  const supportForm = page.getByTestId("support-request-form");
  await supportForm.locator("textarea").fill("Please check in with me this week.");
  await supportForm.getByRole("button").click();
  await expect(page.getByTestId("support-request-status")).toContainText("Please check in with me this week.");

  // 7. Leader adds a prayer.
  await page.getByTestId("prayer-text").fill("Pray for wisdom this week.");
  await page.getByTestId("prayer-submit").click();
  await expect(page.getByTestId("prayer-result")).toBeVisible();
  await expect(page.getByTestId("leader-prayer-list")).toContainText("Pray for wisdom this week.");

  // 8. Pastor care overview.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
  }
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  const pastorCard = page.getByTestId("group-brief").filter({ hasText: "Tuesday Night Care Group" });
  await expect(pastorCard.getByTestId("severity-group-demo")).toContainText("Crisis");
  await expect(page.getByTestId("support-requests")).toContainText("Leader Demo");

  // 9. Pastor group care: shared items and redacted safety flags only.
  await page.getByTestId("open-group-care").first().click();
  await page.waitForURL(/\/pastor\/care\/group-demo$/);
  await expect(page.getByTestId("pastor-care-brief")).toBeVisible();
  const timeline = page.getByTestId("pastor-timeline");
  await expect(timeline).toContainText("Please pray for my mother who is in hospital.");
  await expect(page.locator("body")).not.toContainText("wrestling with doubt");
  await expect(page.locator("body")).not.toContainText("Some days I feel hopeless");
  await expect(timeline.getByTestId("safety-flag").first()).toBeVisible();

  // 10. Hub connectors and CSV import.
  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  for (const id of [
    "care_notes",
    "events",
    "attendance",
    "follow_ups",
    "teaching_resources",
    "google_sheets",
    "whatsapp",
    "church_management",
  ]) {
    await expect(page.getByTestId(`connector-${id}`)).toBeVisible();
  }
  const importForm = page.getByTestId("hub-import-care_notes");
  await importForm
    .locator("textarea")
    .fill(
      [
        "occurred_at,group,title,body,subject,share_with_pastor",
        "2026-12-10,Tuesday Night Care Group,E2E follow-up note,Call Ben about work,Ben,true",
      ].join("\n"),
    );
  await importForm.getByTestId("hub-import-submit-care_notes").click();
  await expect(page.getByTestId("hub-import-care_notes").getByTestId("import-result")).toContainText("Imported 1");
  await expect(page.getByTestId("hub-timeline")).toContainText("E2E follow-up note");

  // 11. Screenshots for visual verification.
  await page.goto("/pastor/care");
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  await page.screenshot({ path: path.join(screenshots, "pastor-care.png"), fullPage: true });

  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  await page.screenshot({ path: path.join(screenshots, "pastor-hub.png"), fullPage: true });

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  await page.screenshot({ path: path.join(screenshots, "leader-care.png"), fullPage: true });

  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  await page.screenshot({ path: path.join(screenshots, "member-care.png"), fullPage: true });
});
