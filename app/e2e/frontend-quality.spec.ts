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
});
