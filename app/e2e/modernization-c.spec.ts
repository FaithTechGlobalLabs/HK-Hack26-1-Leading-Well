import { expect, test, type Locator, type Page } from "@playwright/test";

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

async function signIn(page: Page, role: "leader" | "pastor") {
  await page.goto("/");
  await page.getByTestId(role === "leader" ? "demo-leader" : "demo-pastor").click();
  await page.waitForURL(role === "leader" ? /\/leader$/ : /\/pastor\/care$/);
  await acceptConsentIfShown(page);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
}

async function columnCount(locator: Locator) {
  return locator.evaluate((el) => {
    const tracks = getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean);
    return tracks.length;
  });
}

async function noHorizontalOverflow(page: Page, width: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

async function chartDividers(grid: Locator) {
  return grid.locator(":scope > section").evaluateAll((sections) =>
    sections.map((section) => {
      const style = getComputedStyle(section);
      return {
        top: Number.parseFloat(style.borderTopWidth) || 0,
        bottom: Number.parseFloat(style.borderBottomWidth) || 0,
        left: Number.parseFloat(style.borderLeftWidth) || 0,
        right: Number.parseFloat(style.borderRightWidth) || 0,
      };
    }),
  );
}

async function expectDeferredList(list: Locator) {
  await expect(list).toBeAttached();
  const metrics = await list.evaluate((el) => {
    const style = getComputedStyle(el);
    return { visibility: style.contentVisibility, intrinsic: style.containIntrinsicSize };
  });
  expect(metrics.visibility).toBe("auto");
  expect(metrics.intrinsic).toMatch(/auto/);
  expect(metrics.intrinsic).toMatch(/40rem|640px/);
  return list;
}

async function assertInitialViewportNotDeferred(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const visibility = await page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).contentVisibility);
    expect(visibility, selector).not.toBe("auto");
  }
}

async function assertScrollHeightStable(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(20);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  const first = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(50);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  const second = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(Math.abs(second - first)).toBeLessThanOrEqual(2);
  await page.evaluate(() => window.scrollTo(0, 0));
}

test("container queries adapt stat strip, care brief, chart plate, and attention queue", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  for (const width of [320, 390, 768, 1280]) {
    const height = width === 320 ? 568 : width === 390 ? 844 : width === 768 ? 1024 : 900;
    await page.setViewportSize({ width, height });

    await page.goto("/leader/care/group-demo");
    await expect(page.getByTestId("care-brief")).toBeVisible();
    const wells = page.locator('[data-testid="care-brief"] dl').first();
    expect(await columnCount(wells), `${width}px care brief wells`).toBe(width >= 768 ? 3 : 2);
    await noHorizontalOverflow(page, width);

    await page.goto("/leader/seasons/season-demo");
    await expect(page.getByTestId("needs-dashboard")).toBeVisible();
    const chartGrid = page.locator('[data-testid="needs-dashboard"] section').first().locator("xpath=..");
    expect(await columnCount(chartGrid), `${width}px chart plate`).toBe(width >= 768 ? 3 : 1);
    const dividers = await chartDividers(chartGrid);
    const hasRow = dividers.some((d) => d.top > 0 || d.bottom > 0);
    const hasCol = dividers.some((d) => d.left > 0 || d.right > 0);
    if (width >= 768) {
      expect(hasCol, `${width}px chart vertical dividers`).toBe(true);
      expect(hasRow, `${width}px chart horizontal dividers`).toBe(false);
    } else {
      expect(hasRow, `${width}px chart stacked dividers`).toBe(true);
      expect(hasCol, `${width}px chart stacked dividers`).toBe(false);
    }
    await noHorizontalOverflow(page, width);
  }

  // Container width, not viewport width, drives each component.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  const wells = page.locator('[data-testid="care-brief"] dl').first();
  const wellsContainer = wells.locator("xpath=..");
  await wellsContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "280px";
  });
  expect(await columnCount(wells)).toBe(2);
  await wellsContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "600px";
  });
  expect(await columnCount(wells)).toBe(3);
  await wellsContainer.evaluate((el) => {
    (el as HTMLElement).style.removeProperty("width");
  });

  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  const chartGrid = page.locator('[data-testid="needs-dashboard"] section').first().locator("xpath=..");
  const chartContainer = chartGrid.locator("xpath=..");
  await chartContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "300px";
  });
  expect(await columnCount(chartGrid)).toBe(1);
  await chartContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "700px";
  });
  expect(await columnCount(chartGrid)).toBe(3);
  await chartContainer.evaluate((el) => {
    (el as HTMLElement).style.removeProperty("width");
  });

  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);

  for (const width of [320, 390, 768, 1280]) {
    const height = width === 320 ? 568 : width === 390 ? 844 : width === 768 ? 1024 : 900;
    await page.setViewportSize({ width, height });
    await page.goto("/pastor/care");
    await expect(page.getByTestId("pastor-care-page")).toBeVisible();
    const strip = page.locator("main dl").first();
    expect(await strip.locator("xpath=..").evaluate((el) => el.className)).toContain("@container");
    expect(await columnCount(strip), `${width}px stat strip`).toBe(width >= 768 ? 5 : 2);
    const attentionRow = page.locator('[data-testid="attention-queue-list"] li').first();
    expect(await columnCount(attentionRow), `${width}px attention row`).toBe(width >= 768 ? 3 : 1);
    await noHorizontalOverflow(page, width);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pastor/care");
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  const strip = page.locator("main dl").first();
  const stripContainer = strip.locator("xpath=..");
  await stripContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "280px";
  });
  expect(await columnCount(strip)).toBe(2);
  await stripContainer.evaluate((el) => {
    (el as HTMLElement).style.width = "700px";
  });
  expect(await columnCount(strip)).toBe(5);
  await stripContainer.evaluate((el) => {
    (el as HTMLElement).style.removeProperty("width");
  });

  const queue = page.getByTestId("attention-queue-list");
  const attentionRow = queue.locator("li").first();
  await queue.evaluate((el) => {
    (el as HTMLElement).style.width = "300px";
  });
  expect(await columnCount(attentionRow)).toBe(1);
  await queue.evaluate((el) => {
    (el as HTMLElement).style.width = "700px";
  });
  expect(await columnCount(attentionRow)).toBe(3);
  await queue.evaluate((el) => {
    (el as HTMLElement).style.removeProperty("width");
  });
});

test("season dashboard chart plate adapts at 1280 and 390 with pine and ochre bars", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");
  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();

  const chartGrid = page.locator('[data-testid="needs-dashboard"] section').first().locator("xpath=..");
  const pine = page.locator('[data-testid="needs-dashboard"] [role="meter"] .bg-primary');
  const ochre = page.locator('[data-testid="needs-dashboard"] [role="meter"] .bg-warning');

  expect(await columnCount(chartGrid)).toBe(3);
  const wideDividers = await chartDividers(chartGrid);
  expect(wideDividers.some((d) => d.left > 0 || d.right > 0)).toBe(true);
  expect(wideDividers.some((d) => d.top > 0 || d.bottom > 0)).toBe(false);
  expect(await pine.count()).toBeGreaterThan(0);
  expect(await ochre.count()).toBeGreaterThan(0);
  for (const fill of [pine.first(), ochre.first()]) {
    const transform = await fill.evaluate((el) => getComputedStyle(el).transform);
    expect(transform).not.toBe("none");
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  expect(await columnCount(chartGrid)).toBe(1);
  const narrowDividers = await chartDividers(chartGrid);
  expect(narrowDividers.some((d) => d.top > 0 || d.bottom > 0)).toBe(true);
  expect(narrowDividers.some((d) => d.left > 0 || d.right > 0)).toBe(false);
  expect(await pine.count()).toBeGreaterThan(0);
  expect(await ochre.count()).toBeGreaterThan(0);
  await noHorizontalOverflow(page, 390);
});

test("long timelines and catalog defer rendering while keeping rows reachable", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  await assertInitialViewportNotDeferred(page, [
    '[data-testid="care-brief"]',
    '[data-testid="member-share-link"]',
  ]);
  const leaderTimeline = await expectDeferredList(page.locator('[data-testid="leader-care-timeline"] ul').first());
  const leaderRows = leaderTimeline.locator(":scope > li");
  expect(await leaderRows.count()).toBeGreaterThan(0);
  await leaderRows.last().scrollIntoViewIfNeeded();
  await expect(leaderRows.last()).toBeVisible();
  const leaderFollowUpButton = leaderTimeline.locator('[data-testid^="follow-up-actions-"] button').first();
  await expect(leaderFollowUpButton).toBeVisible();
  await leaderFollowUpButton.focus();
  await expect(leaderFollowUpButton).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
  await assertScrollHeightStable(page);

  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);

  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  await assertInitialViewportNotDeferred(page, [
    '[data-testid="hub-manual-form"]',
    '[data-testid="connector-care_notes"]',
  ]);
  const hubTimeline = await expectDeferredList(page.locator('[data-testid="hub-timeline"] ul').first());
  await hubTimeline.locator(":scope > li").last().scrollIntoViewIfNeeded();
  await expect(hubTimeline.locator(":scope > li").last()).toBeVisible();
  const hubFollowUpButton = hubTimeline.locator('[data-testid^="follow-up-actions-"] button').first();
  await expect(hubFollowUpButton).toBeVisible();
  await hubFollowUpButton.focus();
  await expect(hubFollowUpButton).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
  await assertScrollHeightStable(page);

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  await assertInitialViewportNotDeferred(page, ['[data-testid="pastor-care-brief"]']);
  const pastorTimeline = await expectDeferredList(page.locator('[data-testid="pastor-timeline"] ul').first());
  const pastorLastRow = pastorTimeline.locator(":scope > li").last();
  await pastorLastRow.scrollIntoViewIfNeeded();
  await expect(pastorLastRow).toBeVisible();
  await assertScrollHeightStable(page);

  await page.goto("/pastor");
  await expect(page.getByTestId("catalog-table")).toBeVisible();
  await assertInitialViewportNotDeferred(page, ["main dl", '[data-testid="catalog-table"]']);
  const catalogScroll = page.locator('[data-testid="catalog-table"]').locator("xpath=..");
  const catalogDeferred = await expectDeferredList(catalogScroll);
  expect(await catalogDeferred.evaluate((el) => el.className)).toContain("defer-render");
  const catalogRows = page.locator('[data-testid="catalog-table"] tbody tr');
  expect(await catalogRows.count()).toBeGreaterThan(0);
  const lastCatalogRow = catalogRows.last();
  await lastCatalogRow.scrollIntoViewIfNeeded();
  await expect(lastCatalogRow).toBeVisible();
  const lastCatalogLink = lastCatalogRow.locator("a").first();
  await lastCatalogLink.focus();
  await expect(lastCatalogLink).toBeFocused();
  await assertScrollHeightStable(page);
  expect(await catalogScroll.count()).toBe(1);
});
