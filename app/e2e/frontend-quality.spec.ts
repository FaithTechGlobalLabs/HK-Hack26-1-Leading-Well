import { expect, test, type Page } from "@playwright/test";

async function minTextSizeInViewport(page: Page) {
  return page.evaluate(() => {
    let min = { size: Number.POSITIVE_INFINITY, text: "" };
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      if (!(el instanceof HTMLElement)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.top >= window.innerHeight || rect.bottom <= 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const hasText = Array.from(el.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      );
      if (!hasText) continue;
      const size = Number.parseFloat(style.fontSize);
      if (size < min.size) min = { size, text: (el.textContent ?? "").trim().slice(0, 60) };
    }
    return min;
  });
}

async function visibleText(page: Page) {
  return page.evaluate(() => document.body.innerText);
}

test.describe("frontend quality", () => {
  test("scale and choice controls work from the keyboard", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();

    const checked = page.locator('input[name="pulse-walk"]:checked');
    await expect(checked).toHaveCount(1);
    await expect(checked).toHaveValue("3");
    await checked.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('input[name="pulse-walk"]:checked')).toHaveValue("4");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator('input[name="pulse-walk"]:checked')).toHaveValue("3");

    const consent = page.getByTestId("pulse-consent");
    await consent.focus();
    await page.keyboard.press("Space");
    await expect(consent).toBeChecked();
    await page.keyboard.press("Space");
    await expect(consent).not.toBeChecked();

    await page.goto("/s/demo");
    await expect(page.getByTestId("survey-intro")).toBeVisible();
    for (let i = 0; i < 5; i++) await page.getByTestId("survey-next").click();
    const firstEvent = page.locator('input[name="d_events"]').first();
    await expect(firstEvent).toBeVisible();
    await firstEvent.focus();
    await page.keyboard.press("Space");
    await expect(firstEvent).toBeChecked();
    await page.keyboard.press("Space");
    await expect(firstEvent).not.toBeChecked();
  });

  test("above-the-fold text is at least 13px on landing, member care and survey", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    const cases: Array<[string, number, number]> = [
      ["/", 1280, 900],
      ["/", 320, 568],
      ["/care/demo-care", 390, 844],
      ["/care/demo-care", 320, 568],
      ["/s/demo", 390, 844],
    ];
    for (const [url, width, height] of cases) {
      await page.setViewportSize({ width, height });
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const min = await minTextSizeInViewport(page);
      expect(min.size, `${url} @${width}px: "${min.text}"`).toBeGreaterThanOrEqual(13);
    }
  });

  test("rendered copy has no prose dashes", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const url of ["/", "/care/demo-care", "/s/demo"]) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const text = await visibleText(page);
      expect(text, url).not.toMatch(/\u2014| \u2013 /);
    }
    await page.goto("/s/demo");
    await expect(page.getByTestId("survey-intro")).toBeVisible();
    for (let i = 0; i < 8; i++) {
      const text = await visibleText(page);
      expect(text, `survey step ${i}`).not.toMatch(/\u2014| \u2013 /);
      const next = page.getByTestId("survey-next");
      if ((await next.count()) === 0) break;
      await next.click();
    }
  });

  test("staff workspaces keep calm surfaces, fewer badges and 13px text", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByTestId("demo-leader").click();
    await page.waitForURL(/\/leader$/);
    if (await page.getByTestId("consent-accept").count()) {
      await page.getByTestId("consent-accept").click();
      await page.getByTestId("consent-gate").waitFor({ state: "detached" });
    }
    await page.getByTestId("group-card").first().waitFor();
    expect((await minTextSizeInViewport(page)).size).toBeGreaterThanOrEqual(13);
    const surfaceSelector = ":is(div,ul,ol,li,form,section,article).border";
    const groupBorders = await page.locator(`[data-testid="group-card"] ${surfaceSelector}`).count();
    expect(groupBorders).toBe(0);

    await page.goto("/leader/care/group-demo");
    await expect(page.getByTestId("care-brief")).toBeVisible();
    expect((await minTextSizeInViewport(page)).size).toBeGreaterThanOrEqual(13);
    const leaderSurfaces = await page.evaluate(() => {
      const surfaces = "div.border, ul.border, ol.border, li.border, form.border, section.border, article.border";
      return {
        careBriefBorders: document.querySelectorAll(`[data-testid="care-brief"] ${surfaces}`).length,
        shareBorders: document.querySelectorAll(`[data-testid="member-share-link"] ${surfaces}`).length,
        // Exclude only the approved follow-up-trail-* bordered well from the calm-surface border check.
        timelineBorders: Array.from(document.querySelectorAll(`[data-testid="leader-care-timeline"] ${surfaces}`)).filter((el) => !el.closest('[data-testid^="follow-up-trail-"]')).length,
        careBriefBadges: document.querySelectorAll('[data-testid="care-brief"] span.rounded-full').length,
        prayerBadges: document.querySelectorAll('[data-testid="leader-prayer-list"] span.rounded-full').length,
      };
    });
    expect(leaderSurfaces.careBriefBorders).toBe(0);
    expect(leaderSurfaces.shareBorders).toBe(0);
    expect(leaderSurfaces.timelineBorders).toBe(0);
    expect(leaderSurfaces.careBriefBadges).toBeLessThanOrEqual(1);
    expect(leaderSurfaces.prayerBadges).toBe(0);

    await page.goto("/leader/seasons/season-demo");
    await expect(page.getByTestId("response-count")).toBeVisible();
    expect(await visibleText(page)).not.toMatch(/\u2014| \u2013 /);
    expect((await minTextSizeInViewport(page)).size).toBeGreaterThanOrEqual(13);
    if ((await page.getByTestId("recommendation-card").count()) === 0) {
      await page.getByTestId("generate-recs").click();
    }
    await expect(page.getByTestId("recommendation-card").first()).toBeVisible();
    const recChrome = await page.evaluate(() => ({
      badges: document.querySelectorAll('[data-testid="recommendation-card"] span.rounded-full').length,
      borders: document.querySelectorAll(
        '[data-testid="recommendation-card"] div.border, [data-testid="recommendation-card"] ul.border, [data-testid="recommendation-card"] form.border',
      ).length,
    }));
    expect(recChrome.badges).toBe(0);
    expect(recChrome.borders).toBe(0);
  });

  test("scorecard tables scroll from the keyboard and localize headers", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await page.getByTestId("demo-pastor").click();
    await page.waitForURL(/\/pastor\/care$/);
    if (await page.getByTestId("consent-accept").count()) {
      await page.getByTestId("consent-accept").click();
      await page.getByTestId("consent-gate").waitFor({ state: "detached" });
    }
    expect((await minTextSizeInViewport(page)).size).toBeGreaterThanOrEqual(13);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/pastor/scorecard");
    await expect(page.getByTestId("pastor-scorecard-page")).toBeVisible();
    expect((await minTextSizeInViewport(page)).size).toBeGreaterThanOrEqual(13);
    const region = page.locator('[data-testid="pastor-scorecard-page"] [role="region"]').first();
    await region.scrollIntoViewIfNeeded();
    await expect(region).toHaveAttribute("tabindex", "0");
    await region.focus();
    await expect(region).toBeFocused();
    const before = await region.evaluate((el) => el.scrollLeft);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
    const after = await region.evaluate((el) => el.scrollLeft);
    expect(after).toBeGreaterThan(before);

    await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/pastor/scorecard");
    const flagsTable = page.getByTestId("scorecard-flags");
    await expect(flagsTable).toContainText("提示");
    await expect(flagsTable).toContainText("小組");
    await expect(page.getByTestId("scorecard-weeks")).toContainText("簽到率");
    await expect(page.getByTestId("scorecard-flags").locator("td").filter({ hasText: /Tuesday Night Care Group/ }).first()).toBeVisible();
  });

  test("reduced motion disables transitions and animations", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    const buttonMotion = await page.getByTestId("demo-leader").evaluate((el) => {
      const style = getComputedStyle(el);
      return { property: style.transitionProperty, duration: style.transitionDuration, animation: style.animationName };
    });
    expect(buttonMotion.property === "none" || buttonMotion.duration === "0s").toBe(true);
    expect(buttonMotion.animation).toBe("none");

    await page.goto("/s/demo");
    const progressMotion = await page
      .locator('main [class*="transition-"]')
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return { property: style.transitionProperty, duration: style.transitionDuration, animation: style.animationName };
      });
    expect(progressMotion.property === "none" || progressMotion.duration === "0s").toBe(true);
    expect(progressMotion.animation).toBe("none");
  });

  test("member name sharing requires a name and staff form failures keep input", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await page.getByTestId("pulse-consent").check();
    await page.getByTestId("pulse-share-name").check();
    await expect(page.getByTestId("pulse-submit")).toBeDisabled();
    await expect(page.getByText("Add your name or turn off name sharing to submit.")).toBeVisible();
    await page.getByTestId("pulse-share-name").uncheck();
    await expect(page.getByTestId("pulse-submit")).toBeEnabled();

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
    const followUp = page.getByTestId("leader-follow-up-form");
    await followUp.locator('input[name="title"]').fill("   ");
    await followUp.locator('input[name="due_at"]').fill("2026-12-31");
    await followUp.getByRole("button", { name: "Add" }).click();
    await expect(followUp.getByRole("alert")).toBeVisible();
    await expect(followUp.locator('input[name="title"]')).toHaveValue("   ");
    await expect(followUp.locator('input[name="due_at"]')).toHaveValue("2026-12-31");
  });
});
