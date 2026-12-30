import { expect, test, type Page } from "@playwright/test";

type StaffRole = "leader" | "pastor";

const expectedHrefs: Record<StaffRole, string[]> = {
  pastor: ["/pastor/care", "/pastor/hub", "/pastor"],
  leader: ["/leader"],
};

async function signInStaff(page: Page, role: StaffRole) {
  await page.goto("/");
  await page.getByTestId(role === "pastor" ? "demo-pastor" : "demo-leader").click();
  await page.waitForURL(role === "pastor" ? /\/pastor\/care$/ : /\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
  await expect(page.getByTestId(role === "pastor" ? "pastor-care-page" : "group-card").first()).toBeVisible();
}

async function expectNoEngagementCountersInKpiStrips(strips: ReturnType<Page["locator"]>, minCount: number) {
  const count = await strips.count();
  expect(count).toBeGreaterThanOrEqual(minCount);
  for (let i = 0; i < count; i++) {
    const strip = strips.nth(i);
    await expect(strip.locator('[data-testid="prayer-seen-count"]')).toHaveCount(0);
    await expect(strip.locator('[data-testid="pray-button"]')).toHaveCount(0);
    const labels = await strip.locator("dt").allInnerTexts();
    for (const label of labels) {
      expect(label).not.toMatch(/saw this|person prayed|people prayed/i);
    }
  }
}

for (const role of ["leader", "pastor"] as const) {
  test.describe(`${role} staff navigation`, () => {
    test.beforeEach(async ({ context }) => {
      await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    });

    test("desktop primary nav has at most 4 links and no assistant link at 1280px", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await signInStaff(page, role);

      const desktopLinks = page.locator('header nav[aria-label="Primary"] a');
      await expect(desktopLinks).toHaveCount(expectedHrefs[role].length);
      expect(await desktopLinks.count()).toBeLessThanOrEqual(4);
      await expect(page.locator('header nav[aria-label="Primary"] a[href$="/assistant"]')).toHaveCount(0);
      await expect(page.locator('header a[href$="/assistant"]:visible')).toHaveCount(0);

      const hrefs = await desktopLinks.evaluateAll((els) => els.map((el) => el.getAttribute("href")));
      expect(hrefs).toEqual(expectedHrefs[role]);
      expect(await page.locator("header nav[aria-label] a:visible").count()).toBeLessThanOrEqual(4);
      await expect(page.locator('header nav[aria-label] a[href$="/assistant"]:visible')).toHaveCount(0);
    });

    test("phone mobile menu has at most 4 links and no assistant link at 390px", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await signInStaff(page, role);

      const primaryLinks = page.locator('header nav[aria-label="Primary"] a');
      expect(await primaryLinks.count()).toBeLessThanOrEqual(4);
      await expect(page.locator('header nav[aria-label="Primary"] a[href$="/assistant"]')).toHaveCount(0);

      await page.locator('header button[aria-label="Menu"]').click();
      const panel = page.getByTestId("mobile-nav-panel");
      await expect(panel).toBeVisible();

      const panelLinks = panel.locator("a:visible");
      const count = await panelLinks.count();
      expect(count).toBeGreaterThanOrEqual(expectedHrefs[role].length);
      expect(count).toBeLessThanOrEqual(4);
      await expect(panel.locator('a[href$="/assistant"]')).toHaveCount(0);
      await expect(page.locator('header nav[aria-label] a[href$="/assistant"]:visible')).toHaveCount(0);

      const hrefs = await panelLinks.evaluateAll((els) => els.map((el) => el.getAttribute("href")));
      expect(hrefs).toEqual(expectedHrefs[role]);
      expect(await page.locator("header nav[aria-label] a:visible").count()).toBeLessThanOrEqual(4);
    });

    test("care KPI strips carry zero prayer seen or reaction counters", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await signInStaff(page, role);

      if (role === "pastor") {
        await page.goto("/pastor/care");
        await expect(page.getByTestId("pastor-care-page")).toBeVisible();
        const strips = page.getByTestId("pastor-care-page").locator('div[class*="@container"]:has(> dl)');
        await expectNoEngagementCountersInKpiStrips(strips, 1);
      } else {
        await page.goto("/leader");
        await expect(page.getByTestId("group-card").first()).toBeVisible();
        const leaderStrips = page.locator('main div[class*="@container"]:has(> dl)');
        await expectNoEngagementCountersInKpiStrips(leaderStrips, 0);
        const snapshots = page.getByTestId("care-snapshot");
        expect(await snapshots.count()).toBeGreaterThanOrEqual(1);
        await expect(page.locator('main [data-testid="care-snapshot"] [data-testid="prayer-seen-count"]')).toHaveCount(0);
        await expect(page.locator('main [data-testid="care-snapshot"] [data-testid="pray-button"]')).toHaveCount(0);

        await page.goto("/leader/care/group-demo");
        await expect(page.getByTestId("leader-care-brief")).toBeVisible();
        const briefStrips = page.getByTestId("leader-care-brief").locator('div[class*="@container"]:has(> dl)');
        await expectNoEngagementCountersInKpiStrips(briefStrips, 1);
      }
    });

    test("standalone /assistant still renders on direct navigation", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await signInStaff(page, role);

      const response = await page.goto("/assistant");
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(/\/assistant$/);
      await expect(page.getByTestId("care-assistant-page")).toBeVisible();
    });

    test("zero uncaught page errors and zero horizontal overflow at 390px and 320px", async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 568 });
        if (width === 390) await signInStaff(page, role);
        else await page.goto(role === "pastor" ? "/pastor/care" : "/leader");

        await expect(page.getByTestId(role === "pastor" ? "pastor-care-page" : "group-card").first()).toBeVisible();
        const fits = await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(fits).toBe(true);
      }
      expect(pageErrors).toEqual([]);
    });
  });
}
