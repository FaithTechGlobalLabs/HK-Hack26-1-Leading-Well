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

test.describe("prayer board aggregate support, severity triage and group journey", () => {
  test("member board increments support without cookies, reaction totals, seen counts or severity badges", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: "locale", value: "en", url: "http://localhost" },
      { name: "lw_care_ref", value: "a".repeat(32), domain: "localhost", path: "/care" },
    ]);
    const response = await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();

    const initialHeaders = await response?.allHeaders();
    const initialSetCookie = initialHeaders?.["set-cookie"] ?? "";
    expect(initialSetCookie).toContain("lw_care_ref=");
    expect(initialSetCookie.toLowerCase()).toContain("max-age=0");
    expect(initialSetCookie).toContain("Path=/care");
    await expect.poll(async () => (await context.cookies()).some((c) => c.name === "lw_care_ref")).toBe(false);

    const consent = page.getByTestId("member-consent-notice");
    await consent.locator("summary").click();
    await expect(consent).toContainText("Pilot privacy notice");
    await expect(consent).not.toContainText("anonymous browser reference");
    await expect(consent).not.toContainText("seen counts");

    const list = page.getByTestId("member-prayer-list");
    await expect(list).not.toContainText("wrestling with doubt");
    await expect(list).toContainText("Please pray for my family relationships.");
    await expect(list.getByTestId("prayer-seen-count")).toHaveCount(0);
    await expect(list.getByTestId("severity-badge")).toHaveCount(0);
    await expect(list).not.toContainText(/saw this|person prayed|people prayed/i);

    const concernRow = list.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(concernRow.getByTestId("severity-badge")).toHaveCount(0);

    const form = page.getByTestId("member-prayer-form");
    const text = `E2E board support sample ${Date.now()}`;
    await form.getByTestId("prayer-consent").check();
    await form.getByTestId("prayer-text").fill(text);
    await form.getByTestId("prayer-submit").click();
    await expect(form.getByTestId("prayer-result")).toBeVisible();

    const row = list.locator("li").filter({ hasText: text });
    await expect(row).toHaveCount(1);
    await expect(row.getByTestId("severity-badge")).toHaveCount(0);
    const button = row.getByTestId("pray-button");
    await expect(button).toContainText("Pray · 0");
    await expect(button).not.toHaveAttribute("aria-pressed", /.*/);

    const [firstTap] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/care/demo-care"),
      button.click(),
    ]);
    const tapHeaders = await firstTap.allHeaders();
    expect(tapHeaders["set-cookie"] ?? "").not.toContain("lw_care_ref");
    await expect(button).toContainText("Pray · 1");
    await button.click();
    await expect(button).toContainText("Pray · 2");
    expect((await context.cookies()).some((c) => c.name === "lw_care_ref")).toBe(false);

    await context.addCookies([{ name: "lw_care_ref", value: "b".repeat(32), domain: "localhost", path: "/care" }]);
    const reloadResponse = await page.reload();
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const reloadSetCookie = (await reloadResponse?.allHeaders())?.["set-cookie"] ?? "";
    expect(reloadSetCookie.toLowerCase()).toContain("max-age=0");
    await expect.poll(async () => (await context.cookies()).some((c) => c.name === "lw_care_ref")).toBe(false);
    const reloaded = list.locator("li").filter({ hasText: text });
    await expect(reloaded.getByTestId("pray-button")).toContainText("Pray · 2");

    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByTestId("member-consent-notice")).not.toContainText("匿名瀏覽器參考碼");
    await expect(page.getByTestId("prayer-seen-count")).toHaveCount(0);
  });

  test("leader board sorts and badges severity, prompts concern reach-out, omits seen counts and removes member names from milestones", async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await signIn(page, "leader");
    await page.goto("/leader/care/group-demo");
    await expect(page.getByTestId("care-brief")).toBeVisible();

    const brief = page.getByTestId("care-brief");
    await expect(brief).not.toContainText(/Watch prayers:|Concern prayers:|Crisis prayers:/);

    const journey = page.getByTestId("group-journey");
    await expect(journey).toBeVisible();
    await expect(journey.locator('[data-testid^="journey-week-"]')).toHaveCount(12);
    const tdCounts = await journey
      .locator('[data-testid^="journey-week-"]')
      .evaluateAll((rows) => rows.map((r) => r.querySelectorAll("td").length));
    expect(tdCounts).toEqual(Array(12).fill(4));
    await expect(journey).not.toContainText("Reactions");
    await expect(journey.getByTestId("journey-milestone").filter({ hasText: "Thank you - my job interview went well!" })).toHaveCount(1);
    await expect(journey.getByTestId("journey-milestone").filter({ hasText: "Ka Yan" })).toHaveCount(0);

    const alerts = page.getByTestId("prayer-alert");
    await expect(alerts).toBeVisible();
    const concernAlert = page.getByTestId("prayer-alert-item-ev-prayer-1");
    await expect(concernAlert).toBeVisible();
    await expect(concernAlert).toContainText("Anonymous");
    await expect(concernAlert).toContainText("Concern");
    await expect(concernAlert.getByTestId("prayer-reach-out-ev-prayer-1")).toBeVisible();
    await expect(alerts).not.toContainText("Please pray for my family relationships.");

    const list = page.getByTestId("leader-prayer-list");
    await expect(list).toContainText("Please pray for my mother who is in hospital.");
    await expect(list.getByTestId("prayer-seen-count")).toHaveCount(0);
    await expect(list).not.toContainText(/saw this|person prayed|people prayed/i);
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

    const text = `E2E leader board sample ${Date.now()}`;
    await page.getByTestId("prayer-text").fill(text);
    await page.getByTestId("prayer-submit").click();
    await expect(page.getByTestId("prayer-result")).toBeVisible();
    const row = list.locator("li").filter({ hasText: text });
    await expect(row).toHaveCount(1);
    const button = row.getByTestId("pray-button");
    await expect(button).toContainText("Pray · 0");
    await button.click();
    await expect(button).toContainText("Pray · 1");
    await button.click();
    await expect(button).toContainText("Pray · 2");
    await expect(row.getByTestId("prayer-seen-count")).toHaveCount(0);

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

  test("pastor queue ignores non-crisis concern prayers and pastor views omit severity and engagement counters", async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await signIn(page, "pastor");
    await page.goto("/pastor/care");
    const queue = page.getByTestId("attention-queue");
    await expect(queue).toBeVisible();

    const beforeIds = await queue.locator("[data-testid^='attention-item-']").evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-testid")),
    );
    const beforeGroup2 = await page.getByTestId("attention-item-group-group-demo-2").textContent();

    const card = page.getByTestId("group-brief").filter({ hasText: "Tuesday Night Care Group" });
    await expect(card).not.toContainText(/Watch prayers:|Concern prayers:|Crisis prayers:/);

    const prayerList = page.getByTestId("pastor-prayers");
    await expect(prayerList).toContainText("Please pray for my mother who is in hospital.");
    const sharedRow = prayerList.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(sharedRow.getByTestId("severity-badge")).toHaveCount(0);
    await expect(prayerList).not.toContainText(/person prayed|people prayed/i);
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

    await page.goto("/care/demo-care-2");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const memberForm = page.getByTestId("member-prayer-form");
    const probe = `E2E group two hospital prayer ${Date.now()}`;
    await memberForm.getByTestId("prayer-consent").check();
    await memberForm.getByTestId("prayer-text").fill(probe);
    await memberForm.getByTestId("prayer-submit").click();
    const memberList = page.getByTestId("member-prayer-list");
    await expect(memberList).toContainText(probe);
    const memberProbeRow = memberList.locator("li").filter({ hasText: probe });
    await expect(memberProbeRow.getByTestId("severity-badge")).toHaveCount(0);

    await page.goto("/pastor/care");
    await expect(page.getByTestId("attention-item-group-group-demo-2")).toBeVisible();
    await expect(queue).not.toContainText("Prayer raised a concern");
    const afterIds = await queue.locator("[data-testid^='attention-item-']").evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-testid")),
    );
    expect(afterIds).toEqual(beforeIds);
    expect(await page.getByTestId("attention-item-group-group-demo-2").textContent()).toBe(beforeGroup2);
    html = await page.content();
    expect(html).not.toContain(probe);

    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.reload();
    await expect(page.getByTestId("attention-item-group-group-demo-2")).toBeVisible();
    await expect(page.getByTestId("attention-queue")).not.toContainText("代禱反映需要關注");
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

    await page.goto("/pastor/care/group-demo");
    await expect(page.getByTestId("pastor-group-care")).toBeVisible();
    const journey = page.getByTestId("group-journey");
    await expect(journey).toBeVisible();
    const tdCounts = await journey
      .locator('[data-testid^="journey-week-"]')
      .evaluateAll((rows) => rows.map((r) => r.querySelectorAll("td").length));
    expect(tdCounts).toEqual(Array(12).fill(4));
    await expect(journey).not.toContainText(/Reactions|Watch|Prayer tiers/);
    await expect(journey.getByTestId("journey-milestones-empty")).toBeVisible();

    const timeline = page.getByTestId("pastor-timeline");
    const timelineRow = timeline.locator("li").filter({ hasText: "Please pray for my mother who is in hospital." });
    await expect(timelineRow).toHaveCount(1);
    await expect(timelineRow.getByTestId("severity-badge")).toHaveCount(0);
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
