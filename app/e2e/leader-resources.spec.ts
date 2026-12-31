import fs from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const bpSeeds = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "bibleproject.json"), "utf8")) as Array<{
  id: string;
  title: string;
  url: string;
}>;

async function setStaffCookie(context: BrowserContext, userId: string) {
  await context.addCookies([{ name: "demo_user", value: userId, url: "http://localhost" }]);
}

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-gate")).toHaveCount(0);
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.innerWidth);
}

test.describe("leader resource library", () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  });

  test("redirects signed-out visitors to landing without rendering library data", async ({ page }) => {
    await page.goto("/leader/resources");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("resource-library")).toHaveCount(0);
    await expect(page.locator('[data-testid^="resource-card-"]')).toHaveCount(0);
  });

  test("gates fresh leader on staff consent and reveals library only after accepting", async ({ page, context }) => {
    await setStaffCookie(context, "user-leader-2");
    await page.goto("/leader/resources");
    await expect(page.getByTestId("consent-gate")).toBeVisible();
    await expect(page.getByTestId("resource-library")).toHaveCount(0);
    await expect(page.locator('[data-testid^="resource-card-"]')).toHaveCount(0);

    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-gate")).toHaveCount(0);
    await expect(page.getByTestId("resource-library")).toBeVisible();
    await expect(page.locator('[data-testid^="resource-card-"]').first()).toBeVisible();
  });

  test("one tap from /leader opens chooser with shelf browsing, filters, stored links and group link", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await page.getByTestId("demo-leader").click();
    await page.waitForURL(/\/leader$/);
    await acceptConsentIfShown(page);
    await expect(page.getByTestId("group-card").first()).toBeVisible();

    // weekly care section order is unchanged: digest still sits after care snapshot in the group card
    await page.getByTestId("leader-resources-entry").click();
    await page.waitForURL(/\/leader\/resources$/);
    await expect(page.getByTestId("resource-library")).toBeVisible();

    await expect(page.getByTestId("resource-shelf-prayer")).toBeVisible();
    expect(await page.locator('section[data-testid^="resource-shelf-"]').count()).toBeGreaterThanOrEqual(3);

    await page.getByTestId("resource-shelf-filter-prayer").click();
    await expect(page.getByTestId("resource-shelf-prayer")).toBeVisible();
    await expect(page.getByTestId("resource-shelf-gospels")).toHaveCount(0);

    await page.getByTestId("resource-shelf-browse-all-prayer").click();
    await expect(page.getByTestId("resource-browse")).toBeVisible();
    expect(await page.locator('section[data-testid="resource-browse"] [data-testid^="resource-card-"]').count()).toBeGreaterThanOrEqual(3);

    await page.getByTestId("resource-search-input").fill("zzzz-no-such-study-123");
    await page.getByTestId("resource-filter-submit").click();
    await expect(page.getByTestId("resource-empty")).toBeVisible();
    await expect(page.locator('[data-testid^="resource-card-"]')).toHaveCount(0);

    const target = bpSeeds[0];
    await page.goto(`/leader/resources?browse=1&q=${encodeURIComponent(target.title)}`);
    const card = page.getByTestId(`resource-card-${target.id}`);
    await expect(card).toBeVisible();
    await expect(page.getByTestId(`resource-link-${target.id}`)).toHaveAttribute("href", target.url);
    await expect(page.getByTestId("resource-library").locator('input[name="notes"], textarea, select[name="status"]')).toHaveCount(0);
    await expect(page.getByTestId("resource-library").locator('section[data-testid^="resource-shelf-"]')).toHaveCount(0);

    await page.goto("/leader");
    const careHref = await page.getByTestId("open-care-hub").first().getAttribute("href");
    expect(careHref).toMatch(/^\/leader\/care\/.+/);
    const groupId = careHref!.split("/").pop()!;
    await page.goto(careHref!);
    const groupEntry = page.getByTestId(`leader-resources-entry-${groupId}`);
    await expect(groupEntry).toHaveCount(1);
    await expect(groupEntry).toHaveAttribute("href", "/leader/resources");
  });

  test("allows pastor preview on /leader/resources with read-only catalog and no edit controls", async ({ page, context }) => {
    await setStaffCookie(context, "user-pastor");
    await page.goto("/leader/resources");
    await acceptConsentIfShown(page);
    await expect(page.getByTestId("resource-library")).toBeVisible();
    expect(await page.locator('[data-testid^="resource-card-"]').count()).toBeGreaterThan(0);
    await expect(page.getByTestId("catalog-table")).toHaveCount(0);
    await expect(page.locator('form input[name="notes"], form input[name="priority"], form select[name="status"]')).toHaveCount(0);

    await page.goto("/pastor");
    await expect(page.getByTestId("catalog-table")).toBeVisible();
  });

  test("keeps /pastor catalog pages pastor-only for leaders", async ({ page, context }) => {
    await setStaffCookie(context, "user-leader");
    await page.goto("/leader/resources");
    await acceptConsentIfShown(page);

    await page.goto("/pastor");
    await expect(page).toHaveURL(/\/leader$/);
    await expect(page.getByTestId("catalog-table")).toHaveCount(0);

    await page.goto(`/pastor/resources/${bpSeeds[0].id}`);
    await expect(page).toHaveURL(/\/leader$/);
  });

  test("excludes church-blocked items and pastor internal notes from shelves and search", async ({ page, context }) => {
    const target = bpSeeds[1];
    const noteMarker = "PRIVATE_PASTOR_NOTE_ZQ91";
    await setStaffCookie(context, "user-pastor");

    try {
      await page.goto(`/pastor?q=${encodeURIComponent(target.title)}`);
      const row = page.locator('[data-testid="catalog-table"] tbody tr').filter({ hasText: target.title }).first();
      await expect(row).toBeVisible();
      await row.locator('select[name="status"]').selectOption("blocked");
      await row.locator("summary").first().click();
      await row.locator('input[name="notes"]').fill(noteMarker);
      await row.locator('button[type="submit"]').click();

      await page.goto(`/pastor?status=blocked&q=${encodeURIComponent(target.title)}`);
      const blockedRow = page.locator('[data-testid="catalog-table"] tbody tr').filter({ hasText: target.title }).first();
      await expect(blockedRow).toBeVisible();
      await expect(blockedRow.locator('select[name="status"]')).toHaveValue("blocked");

      await setStaffCookie(context, "user-leader");
      await page.goto("/leader/resources?browse=1");
      await acceptConsentIfShown(page);
      await expect(page.getByTestId("resource-library")).toBeVisible();
      await expect(page.getByTestId(`resource-card-${target.id}`)).toHaveCount(0);
      expect(
        await page.locator('section[data-testid="resource-browse"] [data-testid^="resource-card-"]').count(),
      ).toBeGreaterThan(0);

      await page.goto("/leader/resources");
      await expect(page.getByTestId("resource-library")).toBeVisible();
      await expect(page.getByTestId(`resource-card-${target.id}`)).toHaveCount(0);
      expect(await page.locator('section[data-testid^="resource-shelf-"]').count()).toBeGreaterThanOrEqual(1);

      await page.goto(`/leader/resources?browse=1&q=${encodeURIComponent(target.title)}`);
      await expect(page.getByTestId(`resource-card-${target.id}`)).toHaveCount(0);
      await expect(page.getByTestId("resource-empty")).toBeVisible();
      expect(await page.content()).not.toContain(noteMarker);
    } finally {
      await setStaffCookie(context, "user-pastor");
      await page.goto(`/pastor?q=${encodeURIComponent(target.title)}`);
      const row = page.locator('[data-testid="catalog-table"] tbody tr').filter({ hasText: target.title }).first();
      if (await row.count()) {
        await row.locator('select[name="status"]').selectOption("allowed");
        await row.locator("summary").first().click();
        await row.locator('input[name="notes"]').fill("");
        await row.locator('button[type="submit"]').click();
      }
    }
  });

  test("renders cleanly at 390px with zero page errors and zero horizontal overflow", async ({ page, context }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await setStaffCookie(context, "user-leader");

    await page.goto("/leader/resources");
    await acceptConsentIfShown(page);
    await expect(page.getByTestId("resource-library")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto("/leader/resources?shelf=prayer");
    await expect(page.getByTestId("resource-shelf-prayer")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto("/leader/resources?browse=1");
    await expect(page.getByTestId("resource-browse")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    expect(errors).toEqual([]);
  });
});
