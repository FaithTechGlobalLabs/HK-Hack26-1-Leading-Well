import { expect, test, type Page } from "@playwright/test";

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
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
}

async function expectInvalidField(page: Page, inputSelector: string, hintId: string, expected: "shown" | "hidden") {
  const input = page.locator(inputSelector);
  if (expected === "shown") {
    await expect(page.locator(`#${hintId}`)).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAttribute("aria-describedby", hintId);
    await expect
      .poll(async () =>
        page.evaluate(
          ({ selector }) => {
            const el = document.querySelector(selector) as HTMLElement;
            const probe = document.createElement("span");
            probe.style.borderTopStyle = "solid";
            probe.style.borderTopColor = "var(--destructive)";
            document.body.append(probe);
            const destructive = getComputedStyle(probe).borderTopColor;
            probe.remove();
            return getComputedStyle(el).borderTopColor === destructive;
          },
          { selector: inputSelector },
        ),
      )
      .toBe(true);
  } else {
    await expect(page.locator(`#${hintId}`)).toHaveCount(0);
    await expect(input).toHaveAttribute("aria-invalid", "false");
    expect(await input.getAttribute("aria-describedby")).toBeNull();
  }
}

test("survey name validation waits for interaction and syncs ARIA state", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/s/demo");
  await expect(page.getByTestId("survey-intro")).toBeVisible();
  for (let i = 0; i < 10; i++) {
    if (await page.getByTestId("share-name").count()) break;
    await page.getByTestId("survey-next").click();
  }
  await expect(page.getByTestId("share-name")).toBeVisible();
  const submit = page.getByTestId("survey-submit");
  await expect(submit).toBeEnabled();

  await page.getByTestId("share-name").check();
  await expect(submit).toBeDisabled();
  const input = page.locator("#displayName");
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute("required", "");
  await expectInvalidField(page, "#displayName", "share-name-hint", "hidden");
  await expect(page.locator("#share-name-hint")).toHaveCount(0);

  await input.focus();
  await page.keyboard.press("Tab");
  await expectInvalidField(page, "#displayName", "share-name-hint", "shown");
  await expect(submit).toBeDisabled();

  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("share-name")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();

  await input.fill("Ada");
  await expectInvalidField(page, "#displayName", "share-name-hint", "hidden");
  await expect(submit).toBeEnabled();

  await input.fill("");
  await input.blur();
  await expectInvalidField(page, "#displayName", "share-name-hint", "shown");
  await expect(submit).toBeDisabled();

  await page.getByTestId("share-name").uncheck();
  await expect(input).toHaveCount(0);
  await page.getByTestId("share-name").check();
  await expect(page.locator("#displayName")).toHaveAttribute("aria-invalid", "false");
  await expect(page.locator("#share-name-hint")).toHaveCount(0);
});

test("prayer name validation waits for interaction and tracks submit state", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  const form = page.getByTestId("member-prayer-form");
  await form.getByTestId("prayer-text").fill("Please pray for my exam stress.");
  await form.getByTestId("prayer-consent").check();
  const submit = form.getByTestId("prayer-submit");
  await expect(submit).toBeEnabled();

  await form.getByTestId("prayer-anonymous").uncheck();
  const input = form.locator("#prayer-name");
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute("required", "");
  await expectInvalidField(page, "#prayer-name", "prayer-name-hint", "hidden");
  await expect(submit).toBeDisabled();

  await input.focus();
  await page.keyboard.press("Tab");
  await expectInvalidField(page, "#prayer-name", "prayer-name-hint", "shown");
  await expect(submit).toBeDisabled();

  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(form.getByTestId("prayer-anonymous")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();

  await input.fill("Ada");
  await expectInvalidField(page, "#prayer-name", "prayer-name-hint", "hidden");
  await expect(submit).toBeEnabled();

  await input.fill("");
  await input.blur();
  await expectInvalidField(page, "#prayer-name", "prayer-name-hint", "shown");
  await expect(submit).toBeDisabled();

  await input.fill("Ada");
  await expect(submit).toBeEnabled();
  await form.getByTestId("prayer-anonymous").check();
  await expect(input).toHaveCount(0);
});

test("pulse share-name keeps immediate guidance and turns it into an error after interaction", async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  const form = page.getByTestId("member-pulse-form");
  const submit = form.getByTestId("pulse-submit");
  await form.getByTestId("pulse-consent").check();
  await form.getByTestId("pulse-share-name").check();

  const input = form.locator("#pulse-display-name");
  const hint = page.locator("#pulse-name-hint");
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute("required", "");
  await expect(submit).toBeDisabled();
  await expect(form.getByText("Add your name or turn off name sharing to submit.")).toBeVisible();
  await expect(hint).toBeVisible();
  await expect(hint).toHaveClass(/text-ink-soft/);
  await expect(hint).not.toHaveClass(/text-destructive/);
  await expect(input).toHaveAttribute("aria-invalid", "false");
  expect(await input.getAttribute("aria-describedby")).toBeNull();

  await input.focus();
  await page.keyboard.press("Tab");
  await expect(hint).toHaveClass(/text-destructive/);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute("aria-describedby", "pulse-name-hint");
  await expect(submit).toBeDisabled();

  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(form.getByTestId("pulse-share-name")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();

  await input.fill("Ada");
  await expect(hint).toHaveCount(0);
  await expect(input).toHaveAttribute("aria-invalid", "false");
  expect(await input.getAttribute("aria-describedby")).toBeNull();
  await expect(submit).toBeEnabled();

  await input.fill("");
  await input.blur();
  await expect(hint).toBeVisible();
  await expect(hint).toHaveClass(/text-destructive/);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(submit).toBeDisabled();

  await form.getByTestId("pulse-share-name").uncheck();
  await expect(input).toHaveCount(0);
  await expect(submit).toBeEnabled();
  await form.getByTestId("pulse-share-name").check();
  await expect(form.locator("#pulse-display-name")).toBeVisible();
  await expect(page.locator("#pulse-name-hint")).toHaveClass(/text-ink-soft/);
  await expect(form.locator("#pulse-display-name")).toHaveAttribute("aria-invalid", "false");
  await expect(submit).toBeDisabled();
});

test("mobile navigation uses a popover at 320 and 390 in en and zh-Hant", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByTestId("demo-leader")).toBeVisible();
  expect(await page.locator("header button[popovertarget], header details").count()).toBe(0);
  expect((await headerLayout(page))!.fits).toBe(true);

  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const locales = [
    { cookie: "en", label: "Menu" },
    { cookie: "zh-Hant", label: "選單" },
  ];
  for (const locale of locales) {
    await context.addCookies([{ name: "locale", value: locale.cookie, url: "http://localhost" }]);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/leader");
      await expect(page.getByTestId("group-card").first()).toBeVisible();
      await expect(page.locator("header details")).toHaveCount(0);
      const trigger = page.locator(`header button[aria-label="${locale.label}"]`);
      await expect(trigger).toBeVisible();
      const layout = await headerLayout(page);
      expect(layout!.singleRow).toBe(true);
      expect(layout!.fits).toBe(true);
      expect(layout!.scrollWidth).toBeLessThanOrEqual(width);

      const panel = page.getByTestId("mobile-nav-panel");
      await expect(panel).toBeHidden();
      await trigger.click();
      await expect(panel).toBeVisible();
      expect(await panel.evaluate((el) => el.matches(":popover-open"))).toBe(true);
      await expect(panel.getByRole("navigation", { name: locale.label })).toBeVisible();
      const linkCount = await panel.locator("nav a").count();
      expect(linkCount).toBeGreaterThanOrEqual(1);
      await expect(panel.locator("nav a").first()).toHaveAttribute("href", "/leader");

      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      expect(await panel.evaluate((el) => el.matches(":popover-open"))).toBe(false);
      await expect(trigger).toBeFocused();

      await trigger.click();
      await expect(panel).toBeVisible();
      await page.mouse.click(10, height - 40);
      await expect(panel).toBeHidden();

      await trigger.click();
      await expect(panel).toBeVisible();
      await panel.locator("nav a").first().click();
      await expect(panel).toBeHidden();
    }
  }

  // Link navigation closes the panel and desktop direct nav selector still works.
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/leader");
  await expect(page.getByTestId("group-card").first()).toBeVisible();
  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  const trigger = page.locator('header button[aria-label="Menu"]');
  await trigger.click();
  const panel = page.getByTestId("mobile-nav-panel");
  await expect(panel).toBeVisible();
  await panel.getByRole("link", { name: "Hub", exact: true }).click();
  await page.waitForURL(/\/pastor\/hub$/);
  await expect(panel).toBeHidden();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pastor/care");
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  const navTops = await page
    .locator("header > div > nav a")
    .evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().top)));
  expect(navTops.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...navTops) - Math.min(...navTops)).toBeLessThanOrEqual(2);
  const layout = await headerLayout(page);
  expect(layout!.singleRow).toBe(true);
  expect(layout!.fits).toBe(true);
});

test("mobile navigation falls back to details when popover is unavailable", async ({ page, context }) => {
  await page.addInitScript(() => {
    // Simulate a browser without the Popover API.
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).popover;
  });
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByTestId("demo-leader")).toBeVisible();
  expect(await page.evaluate(() => "popover" in HTMLElement.prototype)).toBe(false);

  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  const details = page.locator("header details.mobile-nav-details");
  await expect(details).toBeVisible();
  await expect(page.getByTestId("mobile-nav-panel")).toHaveCount(0);
  expect(await details.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);

  const summary = details.locator("summary");
  await summary.click();
  expect(await details.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
  await expect(details.getByRole("navigation", { name: "Menu" })).toBeVisible();
  await summary.click();
  expect(await details.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);

  await summary.click();
  await expect(details.getByRole("link", { name: "Hub", exact: true })).toBeVisible();
  await details.getByRole("link", { name: "Hub", exact: true }).click();
  await page.waitForURL(/\/pastor\/hub$/);
  await expect(page.getByTestId("hub-page")).toBeVisible();
  await expect(details).toBeVisible();
  expect(await details.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);
  await expect(page.getByTestId("mobile-nav-panel")).toHaveCount(0);
  expect(await page.evaluate(() => "popover" in HTMLElement.prototype)).toBe(false);
});

test("details disclosures open, close, stay reachable, and honor reduced motion", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/care/demo-care");
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    const memberDetails = page.getByTestId("member-consent-notice");
    const summary = memberDetails.locator("summary").first();
    const content = memberDetails.locator("p").first();
    await expect(content).toBeHidden();
    await summary.click();
    await expect(memberDetails).toHaveAttribute("open", "");
    await expect(content).toBeVisible();
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(memberDetails).not.toHaveAttribute("open", "");
    await expect(content).toBeHidden();
    await page.keyboard.press("Space");
    await expect(memberDetails).toHaveAttribute("open", "");
    await expect(content).toBeVisible();
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/leader/seasons/season-demo");
    await expect(page.getByTestId("response-count")).toBeVisible();
    const observations = page.locator("details").filter({ has: page.locator("summary", { hasText: "Your observations" }) });
    const summary = observations.locator("summary").first();
    await expect(observations).not.toHaveAttribute("open", "");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(observations).toHaveAttribute("open", "");
    const select = observations.locator("select").first();
    await expect(select).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(select).toBeFocused();
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(observations).not.toHaveAttribute("open", "");

    await page.emulateMedia({ reducedMotion: "reduce" });
    const reduced = await observations.evaluate((el) => {
      const style = getComputedStyle(el, "::details-content");
      return { property: style.transitionProperty, duration: style.transitionDuration };
    });
    expect(reduced.property === "none" || reduced.duration === "0s").toBeTruthy();
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/pastor/hub");
    await expect(page.getByTestId("hub-page")).toBeVisible();
    const hubDetails = page
      .locator("details")
      .filter({ has: page.locator("summary", { hasText: "CSV format fields" }) })
      .first();
    const summary = hubDetails.locator("summary").first();
    await summary.click();
    await expect(hubDetails).toHaveAttribute("open", "");
    await expect(hubDetails.locator("code").first()).toBeVisible();
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(hubDetails).not.toHaveAttribute("open", "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reduced = await hubDetails.evaluate((el) => {
      const style = getComputedStyle(el, "::details-content");
      return { property: style.transitionProperty, duration: style.transitionDuration };
    });
    expect(reduced.property === "none" || reduced.duration === "0s").toBeTruthy();
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});
