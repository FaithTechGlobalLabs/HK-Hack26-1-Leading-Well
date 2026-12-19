import { expect, test } from "@playwright/test";

test.describe("member care mobile", () => {
  test("390x844: single language control and support visible before scroll", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByRole("button", { name: "EN", exact: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "繁中", exact: true })).toHaveCount(1);

    const support = page.getByTestId("support-resources");
    await expect(support).toBeVisible();
    const box = await support.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    await expect(page.getByTestId("member-quick-actions").getByRole("link", { name: "Share a prayer" })).toBeVisible();
  });

  test("320x568: support visible before scroll, forms before board, no horizontal scroll", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();

    const support = page.getByTestId("support-resources");
    await expect(support).toBeVisible();
    const box = await support.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(568);
    const quick = await page.getByTestId("member-quick-actions").boundingBox();
    expect(quick).not.toBeNull();
    expect(quick!.y + quick!.height).toBeLessThanOrEqual(568);

    const formsBeforeBoard = await page.evaluate(() => {
      const prayer = document.querySelector('[data-testid="member-prayer-form"]');
      const pulse = document.querySelector('[data-testid="member-pulse-form"]');
      const list = document.querySelector('[data-testid="member-prayer-list"]');
      if (!prayer || !pulse || !list) return false;
      const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return before(prayer, list) && before(pulse, list);
    });
    expect(formsBeforeBoard).toBe(true);

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(320);
  });

  test("390x844 /s/demo: intro has one EN/繁中 pair", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/s/demo");
    await expect(page.getByTestId("survey-intro")).toBeVisible();
    await expect(page.getByRole("button", { name: "EN", exact: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "繁中", exact: true })).toHaveCount(1);
  });
});
