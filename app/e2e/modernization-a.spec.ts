import { expect, test, type Page } from "@playwright/test";

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

async function signInLeader(page: Page) {
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await acceptConsentIfShown(page);
  await page.getByTestId("group-card").first().waitFor();
}

async function noHorizontalOverflow(page: Page, width: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

async function controlMetrics(page: Page) {
  return page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        'main input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), main select, main textarea, main button, main a[class*="inline-flex"]',
      ),
    );
    return nodes
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
          tag: el.tagName.toLowerCase(),
          testId: el.getAttribute("data-testid"),
          minHeight: Number.parseFloat(style.minHeight) || 0,
          height: rect.height,
          width: rect.width,
          left: rect.left,
          right: rect.right,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          overflowY: style.overflowY,
        };
      });
  });
}

test("text-scale metadata is present on public and staff surfaces", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  for (const path of ["/", "/care/demo-care", "/s/demo"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute("content", "scale");
  }
  await signInLeader(page);
  await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute("content", "scale");
});

test("controls keep flexible heights and no horizontal overflow across viewports", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  for (const width of [320, 390, 1280]) {
    const height = width === 320 ? 568 : width === 390 ? 844 : 900;
    await page.setViewportSize({ width, height });

    await page.goto("/");
    await expect(page.getByTestId("demo-leader")).toBeVisible();
    const landingButton = await page.getByTestId("demo-leader").evaluate((el) => {
      const style = getComputedStyle(el);
      return { minHeight: style.minHeight, height: el.getBoundingClientRect().height };
    });
    expect(landingButton.minHeight).toBe("44px");
    expect(landingButton.height).toBeGreaterThanOrEqual(44);
    await noHorizontalOverflow(page, width);

    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const member = await controlMetrics(page);
    for (const item of member) {
      if (item.tag === "input") expect(item.minHeight, `${width}px input`).toBeGreaterThanOrEqual(44);
      if (item.tag === "select") expect(item.minHeight, `${width}px select`).toBeGreaterThanOrEqual(44);
      if (item.tag === "textarea") expect(item.minHeight, `${width}px textarea`).toBeGreaterThanOrEqual(96);
    }
    const prayerVisibility = await page.getByTestId("prayer-visibility").evaluate((el) => getComputedStyle(el).minHeight);
    expect(prayerVisibility).toBe("44px");
    await noHorizontalOverflow(page, width);

    await page.goto("/s/demo");
    await expect(page.getByTestId("survey-intro")).toBeVisible();
    const surveyNext = await page.getByTestId("survey-next").evaluate((el) => ({
      minHeight: getComputedStyle(el).minHeight,
      height: el.getBoundingClientRect().height,
    }));
    expect(surveyNext.minHeight).toBe("44px");
    expect(surveyNext.height).toBeGreaterThanOrEqual(44);
    await noHorizontalOverflow(page, width);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await signInLeader(page);

  for (const width of [320, 390, 1280]) {
    const height = width === 320 ? 568 : width === 390 ? 844 : 900;
    await page.setViewportSize({ width, height });
    await page.goto("/leader");
    await expect(page.getByTestId("group-card").first()).toBeVisible();
    for (const selector of ['#group-name', "#group-locale"]) {
      const metrics = await page.locator(selector).evaluate((el) => {
        const style = getComputedStyle(el);
        return { minHeight: style.minHeight, height: el.getBoundingClientRect().height };
      });
      expect(metrics.minHeight, `${width}px ${selector}`).toBe("44px");
      expect(metrics.height, `${width}px ${selector}`).toBeGreaterThanOrEqual(44);
    }
    await noHorizontalOverflow(page, width);
  }
});

test("200% root text scaling keeps controls visible with no horizontal overflow", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });

  async function scaleAndCheck(path: string, ready: string) {
    await page.goto(path);
    await expect(page.getByTestId(ready).first()).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await page.waitForTimeout(50);
    await noHorizontalOverflow(page, 390);
    const controls = await controlMetrics(page);
    expect(controls.length).toBeGreaterThan(0);
    for (const item of controls) {
      expect(item.left, `${path} ${item.tag} ${item.testId ?? ""} left`).toBeGreaterThanOrEqual(-1);
      expect(item.right, `${path} ${item.tag} ${item.testId ?? ""} right`).toBeLessThanOrEqual(391);
      expect(item.height, `${path} ${item.tag} ${item.testId ?? ""} height`).toBeGreaterThan(0);
      if (item.tag === "input" || item.tag === "select") {
        expect(item.scrollHeight, `${path} ${item.tag} ${item.testId ?? ""} clipped`).toBeLessThanOrEqual(item.clientHeight + 2);
        expect(item.height, `${path} ${item.tag} ${item.testId ?? ""} shorter than min-height`).toBeGreaterThanOrEqual(item.minHeight - 1);
      }
      if (item.tag === "textarea") {
        expect(item.height, `${path} textarea shorter than min-height`).toBeGreaterThanOrEqual(item.minHeight - 1);
        expect(item.overflowY, `${path} textarea clipped`).not.toBe("hidden");
      }
    }
    const clippedLabels = await page.evaluate(() => {
      return Array.from(document.querySelectorAll<HTMLElement>("main label")).filter((label) => {
        const rect = label.getBoundingClientRect();
        if (rect.width <= 2 || rect.height <= 2) return false;
        if (label.classList.contains("sr-only")) return false;
        const style = getComputedStyle(label);
        if (style.display === "none" || style.visibility === "hidden") return false;
        return label.scrollWidth > label.clientWidth + 2 || label.scrollHeight > label.clientHeight + 2;
      }).map((label) => ({
        text: (label.textContent ?? "").trim().slice(0, 40),
        scrollWidth: label.scrollWidth,
        clientWidth: label.clientWidth,
        scrollHeight: label.scrollHeight,
        clientHeight: label.clientHeight,
      }));
    });
    expect(clippedLabels, `${path} clipped labels`).toEqual([]);
  }

  await scaleAndCheck("/", "demo-leader");
  await scaleAndCheck("/care/demo-care", "member-care-page");

  await page.setViewportSize({ width: 1280, height: 900 });
  await signInLeader(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await scaleAndCheck("/leader", "group-card");
});

test("fluid heading sizes stay within their clamp bounds", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  async function h1Size(width: number) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByTestId("demo-leader")).toBeVisible();
    return Number.parseFloat(await page.locator("main h1").first().evaluate((el) => getComputedStyle(el).fontSize));
  }

  const landingNarrow = await h1Size(390);
  const landingWide = await h1Size(1280);
  expect(landingNarrow).toBeGreaterThanOrEqual(31.5);
  expect(landingNarrow).toBeLessThanOrEqual(40.5);
  expect(landingWide).toBeGreaterThanOrEqual(39.5);
  expect(landingWide).toBeLessThanOrEqual(40.5);

  async function memberSize(width: number) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    return Number.parseFloat(await page.locator("main h1").first().evaluate((el) => getComputedStyle(el).fontSize));
  }

  const memberNarrow = await memberSize(390);
  const memberWide = await memberSize(1280);
  expect(memberNarrow).toBeGreaterThanOrEqual(23.5);
  expect(memberNarrow).toBeLessThanOrEqual(32.5);
  expect(memberWide).toBeGreaterThanOrEqual(31.5);
  expect(memberWide).toBeLessThanOrEqual(32.5);

  await page.setViewportSize({ width: 1280, height: 900 });
  await signInLeader(page);

  async function leaderSize(width: number) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/leader");
    await expect(page.getByTestId("group-card").first()).toBeVisible();
    return Number.parseFloat(await page.locator("main h1").first().evaluate((el) => getComputedStyle(el).fontSize));
  }

  const leaderNarrow = await leaderSize(390);
  const leaderWide = await leaderSize(1280);
  expect(leaderNarrow).toBeGreaterThanOrEqual(31.5);
  expect(leaderNarrow).toBeLessThanOrEqual(40.5);
  expect(leaderWide).toBeGreaterThanOrEqual(39.5);
  expect(leaderWide).toBeLessThanOrEqual(40.5);
});

test("meter and survey progress animate with transforms and respect reduced motion", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInLeader(page);

  await page.goto("/leader/seasons/season-demo");
  await expect(page.getByTestId("needs-dashboard")).toBeVisible();
  const meters = page.locator('main [role="meter"]');
  await expect(meters.first()).toBeVisible();
  const meterInfo = await meters.evaluateAll((els) =>
    els.map((meter) => {
      const fill = meter.firstElementChild as HTMLElement | null;
      if (!fill) return null;
      const style = getComputedStyle(fill);
      return {
        transform: style.transform,
        transitionProperty: style.transitionProperty,
        inlineStyle: fill.getAttribute("style") ?? "",
        className: fill.className,
      };
    }),
  );
  expect(meterInfo.length).toBeGreaterThan(0);
  for (const info of meterInfo) {
    expect(info).not.toBeNull();
    expect(info!.className).toContain("origin-left");
    expect(info!.className).toContain("transition-transform");
    expect(info!.className).not.toContain("transition-[width]");
    expect(info!.inlineStyle).toContain("scaleX(");
    expect(info!.inlineStyle).not.toMatch(/(^|;)\s*width\s*:/);
    expect(info!.transitionProperty).toContain("transform");
    expect(info!.transitionProperty).not.toContain("width");
  }
  expect(meterInfo.some((info) => info && info.transform !== "none")).toBe(true);

  await page.goto("/s/demo");
  await expect(page.getByTestId("survey-intro")).toBeVisible();
  await page.getByTestId("survey-next").click();
  const progress = page.locator('main [class*="transition-"]').first();
  await expect(progress).toBeVisible();
  const progressInfo = await progress.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      transitionProperty: style.transitionProperty,
      duration: style.transitionDuration,
      inlineStyle: el.getAttribute("style") ?? "",
      className: el.className,
    };
  });
  expect(progressInfo.className).toContain("transition-transform");
  expect(progressInfo.className).toContain("origin-left");
  expect(progressInfo.inlineStyle).toContain("scaleX(");
  expect(progressInfo.inlineStyle).not.toMatch(/(^|;)\s*width\s*:/);
  expect(progressInfo.transitionProperty).toContain("transform");
  expect(progressInfo.transitionProperty).not.toContain("width");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reduced = await progress.evaluate((el) => {
    const style = getComputedStyle(el);
    return { property: style.transitionProperty, duration: style.transitionDuration, animation: style.animationName };
  });
  expect(reduced.property === "none" || reduced.duration === "0s").toBe(true);
  expect(reduced.animation).toBe("none");
});
