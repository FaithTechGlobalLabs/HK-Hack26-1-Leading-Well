import { expect, test, type Page } from "@playwright/test";

async function headerLayout(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector("header");
    const inner = header?.firstElementChild;
    if (!header || !inner) return null;
    const visible = Array.from(inner.children).filter((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    }) as HTMLElement[];
    const boxes = visible.map((el) => el.getBoundingClientRect());
    const centers = boxes.map((b) => b.top + b.height / 2);
    return {
      singleRow: Math.max(...centers) - Math.min(...centers) <= 12,
      fits: boxes.every((b) => b.left >= -1 && b.right <= window.innerWidth + 1),
      headerHeight: Math.round(header.getBoundingClientRect().height),
      scrollWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    };
  });
}

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

test("landing opens into a single-column entry with one primary action", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByTestId("demo-leader")).toBeVisible();
  await expect(page.getByTestId("demo-pastor")).toBeVisible();
  await expect(page.getByTestId("demo-member-care")).toBeVisible();
  await expect(page.getByTestId("demoSurveyTitle")).toBeVisible();
  // Only the leader demo action is a filled primary action in the main column.
  await expect(page.locator('main [class*="primary-fill"]')).toHaveCount(1);

  const badgeSize = await page.getByTestId("demo-badge").evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  expect(badgeSize).toBeGreaterThanOrEqual(13);

  const layout = await headerLayout(page);
  expect(layout).not.toBeNull();
  expect(layout!.singleRow).toBe(true);
  expect(layout!.fits).toBe(true);
  expect(layout!.scrollWidth).toBeLessThanOrEqual(1280);
});

test("header stays on one row at 320px signed out and signed in", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByTestId("demo-leader")).toBeVisible();
  let layout = await headerLayout(page);
  expect(layout!.singleRow).toBe(true);
  expect(layout!.fits).toBe(true);
  expect(layout!.scrollWidth).toBeLessThanOrEqual(320);

  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await acceptConsentIfShown(page);
  layout = await headerLayout(page);
  expect(layout!.singleRow).toBe(true);
  expect(layout!.fits).toBe(true);
  expect(layout!.scrollWidth).toBeLessThanOrEqual(320);
});

test("demo operator entry opens the ops view and signs out", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-operator").click();
  await page.waitForURL(/\/ops\/pilot/);
  await expect(page.getByTestId("ops-pilot-page")).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: "Operations" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
});

test("desktop staff nav stays on one line and resource page has one h1", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);

  const navTops = await page
    .locator("header > div > nav a")
    .evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().top)));
  expect(navTops.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...navTops) - Math.min(...navTops)).toBeLessThanOrEqual(2);

  const layout = await headerLayout(page);
  expect(layout!.singleRow).toBe(true);

  await page.goto("/pastor/resources/bp-overview-old-testament-tanak");
  await expect(page.getByTestId("tag-review")).toBeVisible();
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toContainText("TaNaK / Old Testament");
  await expect(page.locator("h3")).toHaveCount(0);
});

test.describe("locale cookies", () => {
  test.use({ locale: "en-US" });
  test("uses supported locale cookies and ignores invalid ones", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");

    await context.addCookies([{ name: "locale", value: "fr", url: "http://localhost" }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Accept-Language fallback", () => {
  test.use({ locale: "zh-HK" });
  test("maps an unsupported cookie to a supported browser locale", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "fr", url: "http://localhost" }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  });
});

test("auth callback failure returns to the landing alert", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.goto("/auth/callback");
  await page.waitForURL(/\/\?error=auth$/);
  await expect(page.locator("main [role='alert']")).toContainText("That sign-in link did not work");
});
