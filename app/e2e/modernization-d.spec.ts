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

async function noHorizontalOverflow(page: Page, width: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

async function textareaMetrics(locator: Locator) {
  return locator.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      height: el.getBoundingClientRect().height,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: style.overflowY,
      minHeight: Number.parseFloat(style.minHeight) || 0,
      maxHeight: Number.parseFloat(style.maxHeight) || Number.POSITIVE_INFINITY,
      fieldSizing: style.getPropertyValue("field-sizing"),
    };
  });
}

async function expectGrowth(page: Page, locator: Locator, text: string, label: string) {
  const supported = await page.evaluate(() => CSS.supports("field-sizing", "content"));
  const before = await textareaMetrics(locator);
  await locator.fill(text);
  await page.waitForTimeout(60);
  const after = await textareaMetrics(locator);
  if (supported) {
    expect(after.height, `${label} grows`).toBeGreaterThan(before.height + 10);
    expect(after.height, `${label} respects max height`).toBeLessThanOrEqual(after.maxHeight + 2);
    expect(after.fieldSizing, `${label} field-sizing`).toBe("content");
  } else {
    expect(Math.abs(after.height - before.height), `${label} stays fixed`).toBeLessThanOrEqual(2);
    expect(after.scrollHeight, `${label} scrolls`).toBeGreaterThan(after.clientHeight);
  }
  expect(after.overflowY, `${label} not clipped`).not.toBe("hidden");
  return after;
}

async function accessibleName(locator: Locator) {
  return locator.evaluate((el) => {
    const aria = el.getAttribute("aria-label");
    if (aria) return aria.trim();
    const labels = Array.from((el as HTMLSelectElement).labels ?? []).map((label) => label.textContent?.trim() ?? "");
    return labels.filter(Boolean).join(" ").trim();
  });
}

async function expectBaseSelect(page: Page, select: Locator) {
  await expect(select).toBeVisible();
  expect(await select.evaluate((el) => el.tagName)).toBe("SELECT");
  expect((await accessibleName(select)).length, "select accessible name").toBeGreaterThan(0);
  const baseSupported = await page.evaluate(() => CSS.supports("appearance", "base-select"));
  const appearance = await select.evaluate((el) => getComputedStyle(el).appearance);
  if (baseSupported) expect(appearance).toBe("base-select");
  else expect(appearance).not.toBe("base-select");
}

test("textareas auto-grow within their cap and fall back to scrolling", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  const prayerText = page.getByTestId("prayer-text");
  const notes = "Please pray for wisdom and peace this week.\n".repeat(20);
  const prayerMetrics = await expectGrowth(page, prayerText, notes, "member prayer");
  expect(prayerMetrics.minHeight).toBeGreaterThanOrEqual(96);
  await expectGrowth(page, page.getByTestId("pulse-note"), notes, "member check-in note");

  // Fallback simulation: a browser without field-sizing keeps the fixed height and scrolls.
  await page.addStyleTag({ content: "textarea { field-sizing: fixed !important; }" });
  await prayerText.fill("");
  await page.waitForTimeout(60);
  const fixedBefore = await textareaMetrics(prayerText);
  await prayerText.fill(notes);
  await page.waitForTimeout(60);
  const fixedAfter = await textareaMetrics(prayerText);
  expect(Math.abs(fixedAfter.height - fixedBefore.height), "fallback keeps height").toBeLessThanOrEqual(2);
  expect(fixedAfter.scrollHeight, "fallback scrolls").toBeGreaterThan(fixedAfter.clientHeight);
  expect(fixedAfter.overflowY).not.toBe("hidden");
  await page.setViewportSize({ width: 320, height: 568 });
  await noHorizontalOverflow(page, 320);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow(page, 390);

  await page.goto("/s/demo");
  await expect(page.getByTestId("survey-intro")).toBeVisible();
  for (let i = 0; i < 10; i++) {
    if (await page.getByTestId("free-text").count()) break;
    await page.getByTestId("survey-next").click();
  }
  const freeText = page.getByTestId("free-text");
  await expect(freeText).toBeVisible();
  await expectGrowth(page, freeText, "A long free-text answer about work stress and prayer.\n".repeat(20), "survey free text");
  await page.setViewportSize({ width: 320, height: 568 });
  await noHorizontalOverflow(page, 320);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow(page, 390);

  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  const leaderNote = page.locator("#note-body");
  await leaderNote.scrollIntoViewIfNeeded();
  await expectGrowth(page, leaderNote, "Leader care note line about follow-up.\n".repeat(25), "leader note");
  await page.setViewportSize({ width: 320, height: 568 });
  await noHorizontalOverflow(page, 320);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow(page, 390);

  await page.setViewportSize({ width: 1280, height: 900 });
  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  const csv = page.locator("#csv-care_notes");
  await csv.scrollIntoViewIfNeeded();
  const csvLines = Array.from(
    { length: 24 },
    (_, i) => `2026-12-${String((i % 20) + 1).padStart(2, "0")},Tuesday Night Care Group,Imported note ${i},Call Ben about work,Ben,true`,
  ).join("\n");
  await expectGrowth(page, csv, csvLines, "hub CSV paste");
  await page.setViewportSize({ width: 320, height: 568 });
  await noHorizontalOverflow(page, 320);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow(page, 390);
});

test("select controls use base-select progressively across surfaces and locales", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  // Ensure a recommendation with feedback exists so the rating select renders.
  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  if ((await page.getByTestId("recommendation-card").count()) === 0) {
    await page.getByTestId("generate-recs").click();
  }
  await expect(page.getByTestId("recommendation-card").first()).toBeVisible();
  if ((await page.locator('select[name="rating"]').count()) === 0) {
    await page.getByTestId("pick-rec").first().click();
    await expect(page.locator('select[name="rating"]').first()).toBeVisible();
  }

  for (const locale of ["en", "zh-Hant"]) {
    await context.addCookies([{ name: "locale", value: locale, url: "http://localhost" }]);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });

      await page.goto("/care/demo-care");
      await expect(page.getByTestId("member-care-page")).toBeVisible();
      const visibility = page.getByTestId("prayer-visibility");
      await expectBaseSelect(page, visibility);
      await visibility.selectOption("leaders");
      expect(await visibility.inputValue()).toBe("leaders");
      await visibility.selectOption("group");
      expect(await visibility.inputValue()).toBe("group");
      await noHorizontalOverflow(page, width);
      if (width === 390) {
        const form = page.getByTestId("member-prayer-form");
        await form.getByTestId("prayer-text").fill(`Select prayer ${locale}`);
        await form.getByTestId("prayer-consent").check();
        await form.getByTestId("prayer-visibility").selectOption("group");
        await form.getByTestId("prayer-submit").click();
        await expect(form.getByTestId("prayer-result")).toBeVisible();
      }

      await page.goto("/leader");
      await expect(page.getByTestId("group-card").first()).toBeVisible();
      const groupLocale = page.locator("#locale-group-demo");
      await expectBaseSelect(page, groupLocale);
      await groupLocale.selectOption("en");
      expect(await groupLocale.inputValue()).toBe("en");
      await groupLocale.selectOption("zh-Hant");
      expect(await groupLocale.inputValue()).toBe("zh-Hant");
      const newGroupLocale = page.locator("#group-locale");
      await expectBaseSelect(page, newGroupLocale);
      await newGroupLocale.selectOption("en");
      expect(await newGroupLocale.inputValue()).toBe("en");
      await noHorizontalOverflow(page, width);

      await page.goto("/leader/seasons/season-demo");
      await expect(page.getByTestId("needs-dashboard")).toBeVisible();
      const obsDetails = page.locator("details").filter({ has: page.locator('select[name^="obs_"]') });
      await obsDetails.locator("summary").first().click();
      const obsSelect = obsDetails.locator('select[name^="obs_"]').first();
      await expectBaseSelect(page, obsSelect);
      await obsSelect.selectOption("4");
      expect(await obsSelect.inputValue()).toBe("4");
      await obsSelect.selectOption("");
      expect(await obsSelect.inputValue()).toBe("");
      const rating = page.locator('select[name="rating"]').first();
      await expectBaseSelect(page, rating);
      await rating.selectOption("5");
      expect(await rating.inputValue()).toBe("5");
      await rating.selectOption("");
      expect(await rating.inputValue()).toBe("");
      await noHorizontalOverflow(page, width);
    }
  }

  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/leader");
  await expect(page.getByTestId("group-card").first()).toBeVisible();
  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);

  for (const locale of ["en", "zh-Hant"]) {
    await context.addCookies([{ name: "locale", value: locale, url: "http://localhost" }]);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });

      await page.goto("/pastor/hub");
      await expect(page.getByTestId("hub-page")).toBeVisible();
      const manualGroup = page.locator("#manual-group");
      await expectBaseSelect(page, manualGroup);
      await manualGroup.selectOption("group-demo");
      expect(await manualGroup.inputValue()).toBe("group-demo");
      await manualGroup.selectOption("");
      expect(await manualGroup.inputValue()).toBe("");
      const manualKind = page.locator("#manual-kind");
      await expectBaseSelect(page, manualKind);
      await manualKind.selectOption("follow_up");
      expect(await manualKind.inputValue()).toBe("follow_up");
      await noHorizontalOverflow(page, width);

      await page.goto("/pastor");
      await expect(page.getByTestId("catalog-table")).toBeVisible();
      for (const name of ["source", "status", "tags"]) {
        await expectBaseSelect(page, page.locator(`form[method="get"] select[name="${name}"]`));
      }
      const sourceFilter = page.locator('form[method="get"] select[name="source"]');
      await sourceFilter.selectOption("bibleproject");
      await page.locator('form[method="get"] button[type="submit"]').click();
      await page.waitForURL(/source=bibleproject/);
      await expect(page.getByTestId("catalog-table")).toBeVisible();
      const statusFilter = page.locator('form[method="get"] select[name="status"]');
      await statusFilter.selectOption("allowed");
      expect(await statusFilter.inputValue()).toBe("allowed");
      const rowStatus = page.locator('[data-testid="catalog-table"] select[name="status"]').first();
      await expectBaseSelect(page, rowStatus);
      await rowStatus.selectOption("blocked");
      expect(await rowStatus.inputValue()).toBe("blocked");
      await rowStatus.selectOption("allowed");
      expect(await rowStatus.inputValue()).toBe("allowed");
      await noHorizontalOverflow(page, width);
    }
  }

  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/pastor");
  await expect(page.getByTestId("catalog-table")).toBeVisible();
  await noHorizontalOverflow(page, 320);
  await page.goto("/pastor/hub");
  await expect(page.getByTestId("hub-page")).toBeVisible();
  await noHorizontalOverflow(page, 320);
});
