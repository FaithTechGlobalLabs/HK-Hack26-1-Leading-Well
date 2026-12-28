import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, role: "leader" | "pastor") {
  await page.goto("/");
  await page.getByTestId(role === "leader" ? "demo-leader" : "demo-pastor").click();
  await page.waitForURL(role === "leader" ? /\/leader$/ : /\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-gate")).toHaveCount(0);
  }
}

test.describe("prayer board engagement, severity triage and group journey", () => {
  test("member board toggles one reaction, records unique seen counts and shows the browser reference notice", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByTestId("member-consent-notice")).toContainText("anonymous browser reference");

    const list = page.getByTestId("member-prayer-list");
    await expect(list).not.toContainText("wrestling with doubt");
    await expect(list).toContainText("Please pray for my family relationships.");

    const form = page.getByTestId("member-prayer-form");
    const text = `E2E board reaction sample ${Date.now()}`;
    await form.getByTestId("prayer-consent").check();
    await form.getByTestId("prayer-text").fill(text);
    await form.getByTestId("prayer-submit").click();
    await expect(form.getByTestId("prayer-result")).toBeVisible();

    const row = list.locator("li").filter({ hasText: text });
    await expect(row).toHaveCount(1);
    const button = row.getByTestId("pray-button");
    await expect(button).toContainText("Pray · 0");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(row.getByTestId("prayer-seen-count")).toContainText("1 member saw this");

    await button.click();
    await expect(button).toContainText("Prayed · 1");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await button.click();
    await expect(button).toContainText("Pray · 0");
    await expect(button).toHaveAttribute("aria-pressed", "false");

    await page.reload();
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const reloaded = page.getByTestId("member-prayer-list").locator("li").filter({ hasText: text });
    await expect(reloaded.getByTestId("prayer-seen-count")).toContainText("1 member saw this");
    await expect(reloaded.getByTestId("pray-button")).toContainText("Pray · 0");

    // Privacy notice explains the anonymous browser reference in Traditional Chinese too.
    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByTestId("member-consent-notice")).toContainText("匿名瀏覽器參考碼");
  });

  test("leader board sorts and badges severity, alerts crisis and concern, records engagement and creates a reach-out follow-up", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await signIn(page, "leader");
    await page.goto("/leader/care/group-demo");
    await expect(page.getByTestId("care-brief")).toBeVisible();

    const journey = page.getByTestId("group-journey");
    await expect(journey).toBeVisible();
    await expect(journey.locator('[data-testid^="journey-week-"]')).toHaveCount(12);
    await expect(journey.getByTestId("journey-milestone").filter({ hasText: "Thank you - my job interview went well!" })).toHaveCount(1);
    await expect(journey.getByTestId("journey-milestone").first()).toContainText("Ka Yan");

    const alerts = page.getByTestId("prayer-alert");
    await expect(alerts).toBeVisible();
    const concernAlert = page.getByTestId("prayer-alert-item-ev-prayer-1");
    await expect(concernAlert).toBeVisible();
    await expect(concernAlert).toContainText("Anonymous");
    await expect(concernAlert).toContainText("Concern");
    await expect(alerts).not.toContainText("Please pray for my family relationships.");

    const list = page.getByTestId("leader-prayer-list");
    await expect(list).toContainText("Please pray for my mother who is in hospital.");
    const concernRow = list.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(concernRow).toContainText("Concern");
    const watchRow = list.locator("li").filter({ hasText: "Please pray for my family relationships." });
    await expect(watchRow).toContainText("Watch");

    const texts = await list.locator("li").allTextContents();
    const indexOf = (needle: string) => texts.findIndex((t) => t.includes(needle));
    expect(indexOf("wrestling with doubt")).toBeGreaterThanOrEqual(0);
    expect(indexOf("wrestling with doubt")).toBeLessThan(indexOf("Please pray for my mother who is in hospital."));
    expect(indexOf("Please pray for my mother who is in hospital.")).toBeLessThan(indexOf("Please pray for my family relationships."));
    expect(indexOf("Please pray for my family relationships.")).toBeLessThan(indexOf("Pray for wisdom and rest as I shepherd this group."));

    // Leader reaction toggle and seen counts on a fresh prayer.
    const text = `E2E leader board sample ${Date.now()}`;
    await page.getByTestId("prayer-text").fill(text);
    await page.getByTestId("prayer-submit").click();
    await expect(page.getByTestId("prayer-result")).toBeVisible();
    const row = list.locator("li").filter({ hasText: text });
    await expect(row).toHaveCount(1);
    const button = row.getByTestId("pray-button");
    await expect(button).toContainText("Pray · 0");
    await expect(row.getByTestId("prayer-seen-count")).toContainText("0 members saw this");
    await button.click();
    await expect(button).toContainText("Prayed · 1");
    await button.click();
    await expect(button).toContainText("Pray · 0");

    // Reach-out creates an open follow-up without copying the prayer body.
    const reachOut = concernAlert.getByTestId("prayer-reach-out-ev-prayer-1");
    await reachOut.locator('input[name="due_at"]').fill("2027-01-15");
    await reachOut.getByRole("button", { name: "Start follow-up" }).click();
    await expect(concernAlert.getByTestId("reach-out-created-ev-prayer-1")).toContainText("Follow-up created");
    const timeline = page.getByTestId("leader-care-timeline");
    const followUpRow = timeline.locator('[data-testid^="follow-up-row-"]').filter({ hasText: "Reach out after prayer alert" }).last();
    await expect(followUpRow).toBeVisible();
    await expect(followUpRow).not.toContainText("hospital");
    await expect(followUpRow).not.toContainText("Anonymous");
  });

  test("pastor sees aggregate severity counts and journey buckets without unshared prayer content", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await signIn(page, "pastor");

    const card = page.getByTestId("group-brief").filter({ hasText: "Tuesday Night Care Group" });
    await expect(card).toContainText(/Concern prayers: [1-9]/);
    await expect(card).toContainText(/Watch prayers: [1-9]/);

    const prayerList = page.getByTestId("pastor-prayers");
    await expect(prayerList).toContainText("Please pray for my mother who is in hospital.");
    const sharedRow = prayerList.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(sharedRow).toContainText("Concern");
    await expect(prayerList).not.toContainText("wrestling with doubt");
    await expect(prayerList).not.toContainText("Please pray for my family relationships.");

    let html = await page.content();
    for (const secret of [
      "wrestling with doubt",
      "Please pray for my family relationships.",
      "ev-prayer-3",
      "ev-prayer-5",
    ]) {
      expect(html).not.toContain(secret);
    }

    // Unshared non-crisis prayer in the second group raises the aggregate concern reason in the queue.
    await page.goto("/care/demo-care-2");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const memberForm = page.getByTestId("member-prayer-form");
    const probe = `E2E group two hospital prayer ${Date.now()}`;
    await memberForm.getByTestId("prayer-consent").check();
    await memberForm.getByTestId("prayer-text").fill(probe);
    await memberForm.getByTestId("prayer-submit").click();
    await expect(page.getByTestId("member-prayer-list")).toContainText(probe);

    await page.goto("/pastor/care");
    const queueItem = page.getByTestId("attention-item-group-group-demo-2");
    await expect(queueItem).toBeVisible();
    await expect(queueItem).toContainText("Prayer raised a concern");
    await expect(queueItem).toContainText("Concern");
    const secondCard = page.getByTestId("group-brief").filter({ hasText: "Friday Women's Group" });
    await expect(secondCard).toContainText("Concern prayers: 1");
    html = await page.content();
    expect(html).not.toContain(probe);

    // Queue reason localizes in Traditional Chinese.
    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.reload();
    await expect(page.getByTestId("attention-item-group-group-demo-2")).toContainText("代禱反映需要關注");
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

    // Pastor group care: aggregate journey counts, hidden unshared rows and permitted milestones only.
    await page.goto("/pastor/care/group-demo");
    await expect(page.getByTestId("pastor-group-care")).toBeVisible();
    const journey = page.getByTestId("group-journey");
    await expect(journey).toBeVisible();
    const sums = await journey.evaluate((el) => {
      const rows = Array.from(el.querySelectorAll('[data-testid^="journey-week-"]'));
      let watch = 0;
      let concern = 0;
      let crisis = 0;
      for (const row of rows) {
        const cells = row.querySelectorAll("td");
        watch += Number(cells[5]?.textContent ?? 0);
        concern += Number(cells[6]?.textContent ?? 0);
        crisis += Number(cells[7]?.textContent ?? 0);
      }
      return { rows: rows.length, watch, concern, crisis };
    });
    expect(sums.rows).toBe(12);
    expect(sums.concern).toBeGreaterThanOrEqual(2);
    expect(sums.watch).toBeGreaterThanOrEqual(1);
    await expect(journey.getByTestId("journey-milestones-empty")).toBeVisible();

    const timeline = page.getByTestId("pastor-timeline");
    const timelineRow = timeline.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(timelineRow).toContainText("Concern");
    await expect(timeline).not.toContainText("wrestling with doubt");
    await expect(timeline).not.toContainText("Please pray for my family relationships.");
    html = await page.content();
    for (const secret of [
      "wrestling with doubt",
      "Please pray for my family relationships.",
      "ev-prayer-3",
      "ev-prayer-5",
    ]) {
      expect(html).not.toContain(secret);
    }
  });

  test("leader group journey shows the empty state for a group with no evidence", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await signIn(page, "leader");
    const name = `E2E Empty Group ${Date.now()}`;
    await page.locator("#group-name").fill(name);
    await page.getByRole("button", { name: "Create group" }).click();
    const card = page.getByTestId("group-card").filter({ hasText: name });
    await expect(card).toBeVisible();
    await card.getByTestId("open-care-hub").click();
    await page.waitForURL(/\/leader\/care\//);
    await expect(page.getByTestId("group-journey")).toBeVisible();
    await expect(page.getByTestId("group-journey-empty")).toContainText("No group activity in the last 12 weeks yet.");
    await expect(page.locator('[data-testid^="journey-week-"]')).toHaveCount(0);
    await expect(page.getByTestId("prayer-alert")).toHaveCount(0);
  });
});
