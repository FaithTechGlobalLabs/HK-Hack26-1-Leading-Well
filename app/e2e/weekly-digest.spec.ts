import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import zh from "../messages/zh-Hant.json";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

function hkWeekBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  const localDate = Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")));
  const weekday = new Date(localDate).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const weekStart = localDate - mondayOffset * DAY - 8 * HOUR;
  const weekEnd = weekStart + 7 * DAY;
  return { weekStart, weekEnd };
}

function hkYmd(ms: number) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDaysToYmd(ymd: string, days: number) {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY).toISOString().slice(0, 10);
}

function formatHkDate(ms: number) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Hong_Kong", dateStyle: "medium" }).format(new Date(ms));
}

async function signIn(page: Page, role: "leader" | "pastor") {
  await page.goto("/");
  await page.getByTestId(role === "leader" ? "demo-leader" : "demo-pastor").click();
  await page.waitForURL(role === "leader" ? /\/leader$/ : /\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-gate")).toHaveCount(0);
  }
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
}

async function addLeaderFollowUp(page: Page, title: string, dueDate: string) {
  const timeline = page.getByTestId("leader-care-timeline");
  const form = page.getByTestId("leader-follow-up-form");
  await form.locator('input[name="title"]').fill(title);
  await form.locator('input[name="due_at"]').fill(dueDate);
  await form.getByRole("button", { name: "Add" }).click();
  const row = timeline.locator('[data-testid^="follow-up-row-"]').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  const testId = await row.getAttribute("data-testid");
  expect(testId).toContain("follow-up-row-");
  return testId!.replace("follow-up-row-", "");
}

async function addSupportRequest(page: Page, message: string) {
  const form = page.getByTestId("support-request-form");
  const status = page.getByTestId("support-request-status");
  const before = await status.locator("li").count();
  await form.locator("textarea").fill(message);
  await form.getByRole("button").click();
  await expect(status.locator("li")).toHaveCount(before + 1);
}

test("weekly digest: per-group sections, rows, links, ordering, suppression and redaction", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const { weekStart, weekEnd } = hkWeekBounds();
  const expectedRange = `${formatHkDate(weekStart)} to ${formatHkDate(weekEnd - 1)}`;
  const groupCard = page.getByTestId("group-card").filter({ hasText: "Tuesday Night Care Group" });
  await expect(groupCard).toBeVisible();
  const digest = page.getByTestId("weekly-digest-group-demo");
  await expect(digest).toBeVisible();
  await expect(digest.getByRole("heading", { level: 3, name: "This week" })).toBeVisible();
  await expect(digest.getByTestId("weekly-range-group-demo")).toHaveText(expectedRange);

  const overdueFollowUp = digest.getByTestId("weekly-item-follow-up-ev-followup-1");
  await expect(overdueFollowUp).toContainText("Check in with Ben after two missed meetings");
  await expect(overdueFollowUp).toContainText("Open");
  await expect(overdueFollowUp).toContainText("Due");
  const seededSupport = digest.getByTestId("weekly-item-support-ev-support-1");
  await expect(seededSupport).toContainText("I feel under-equipped to support a member walking through grief.");
  const crisisSignal = digest.getByTestId("weekly-item-signal-crisis");
  await expect(crisisSignal.locator("p").first()).toHaveText("Safety concern");
  await expect(crisisSignal.locator("p").first()).toHaveClass(/text-destructive/);
  await expect(crisisSignal).not.toContainText("ev-");
  await expect(digest.getByTestId("weekly-item-signal-overdue_follow_ups")).toHaveCount(0);

  const rows = await digest.locator("li").evaluateAll((items) =>
    items.map((item) => ({
      testId: item.getAttribute("data-testid") ?? "",
      text: item.textContent ?? "",
      links: Array.from(item.querySelectorAll("a")).map((link) => ({
        label: link.textContent?.trim() ?? "",
        href: link.getAttribute("href") ?? "",
      })),
    })),
  );
  expect(rows.length).toBeGreaterThanOrEqual(4);
  for (const row of rows) {
    expect(row.links).toHaveLength(1);
    expect(row.links[0]).toEqual({ label: "Open group care", href: "/leader/care/group-demo" });
  }

  const kinds = rows.map((row) =>
    row.testId.startsWith("weekly-item-follow-up-")
      ? "follow-up"
      : row.testId.startsWith("weekly-item-support-")
        ? "support"
        : "signal",
  );
  const lastFollowUp = kinds.lastIndexOf("follow-up");
  const firstSupport = kinds.indexOf("support");
  const lastSupport = kinds.lastIndexOf("support");
  const firstSignal = kinds.indexOf("signal");
  expect(lastFollowUp).toBeGreaterThanOrEqual(0);
  expect(firstSupport).toBeGreaterThan(lastFollowUp);
  expect(firstSignal).toBeGreaterThan(lastSupport);
  expect(kinds.slice(firstSignal).every((kind) => kind === "signal")).toBe(true);

  const signalIds = rows.filter((row) => row.testId.startsWith("weekly-item-signal-")).map((row) => row.testId);
  expect(new Set(signalIds).size).toBe(signalIds.length);
  const digestText = await digest.innerText();
  for (const secret of [
    "Some days I feel hopeless",
    "wrestling with doubt",
    "I don't want to live",
    "Ka Yan",
    "Hospital visit follow-up",
    "After-group note",
    "Send study guide to Grace",
  ]) {
    expect(digestText).not.toContain(secret);
  }

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const groupName = `E2E weekly empty ${suffix}`;
  await page.locator("#group-name").fill(groupName);
  await page.getByRole("button", { name: "Create group" }).click();

  const newCard = page.getByTestId("group-card").filter({ hasText: groupName });
  await expect(newCard).toHaveCount(1);
  const newDigest = newCard.locator('[data-testid^="weekly-digest-"]');
  await expect(newDigest).toHaveCount(1);
  const digestTestId = await newDigest.getAttribute("data-testid");
  expect(digestTestId).toMatch(/^weekly-digest-/);
  const newGroupId = digestTestId!.replace("weekly-digest-", "");
  await expect(newDigest).toHaveAttribute("aria-labelledby", `weekly-heading-${newGroupId}`);
  await expect(newDigest.getByRole("heading", { level: 3, name: "This week" })).toBeVisible();
  await expect(newCard.getByTestId(`weekly-empty-${newGroupId}`)).toHaveText("No actions this week.");
  await expect(newCard.getByTestId(`weekly-range-${newGroupId}`)).toHaveCount(0);
  await expect(newCard.getByTestId(`weekly-list-${newGroupId}`)).toHaveCount(0);

  const groupCount = await page.getByTestId("group-card").count();
  expect(groupCount).toBeGreaterThanOrEqual(2);
  await expect(page.locator('[data-testid^="weekly-digest-"]')).toHaveCount(groupCount);
});

test("weekly digest: long text wraps and refreshes after leader follow-up and support changes", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const { weekEnd } = hkWeekBounds();
  const dueByWeekEnd = hkYmd(weekEnd - 1);
  const dueAfterWeekEnd = addDaysToYmd(dueByWeekEnd, 7);
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const longToken = "care".repeat(16);
  const titleA = `E2E weekly A ${suffix} ${longToken}`;
  const titleB = `E2E weekly B ${suffix}`;
  const titleLater = `E2E weekly later ${suffix}`;
  const longSupport = `E2E support ${suffix} ${"prayer".repeat(20)}`;

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  const followUpId = await addLeaderFollowUp(page, titleA, dueByWeekEnd);
  await addLeaderFollowUp(page, titleB, dueByWeekEnd);
  await addLeaderFollowUp(page, titleLater, dueAfterWeekEnd);
  await addSupportRequest(page, longSupport);
  const supportStatus = page.getByTestId("support-request-status");
  const beforeBlank = await supportStatus.locator("li").count();
  const supportForm = page.getByTestId("support-request-form");
  await supportForm.locator("textarea").fill("");
  await supportForm.getByRole("button").click();
  await expect(supportStatus.locator("li")).toHaveCount(beforeBlank + 1);

  await page.goto("/leader");
  const digest = page.getByTestId("weekly-digest-group-demo");
  await expect(digest).toBeVisible();
  const followUpItems = digest.locator('[data-testid^="weekly-item-follow-up-"]');
  const supportItems = digest.locator('[data-testid^="weekly-item-support-"]');
  const rowA = followUpItems.filter({ hasText: titleA });
  const rowB = followUpItems.filter({ hasText: titleB });
  const longSupportRow = supportItems.filter({ hasText: longSupport });
  await expect(rowA).toHaveCount(1);
  await expect(rowB).toHaveCount(1);
  await expect(longSupportRow).toHaveCount(1);
  await expect(followUpItems.filter({ hasText: titleLater })).toHaveCount(0);
  const rowATestId = await rowA.getAttribute("data-testid");
  expect(rowATestId).toBe(`weekly-item-follow-up-${followUpId}`);
  const rowBTestId = await rowB.getAttribute("data-testid");
  const orderedIds = await digest.locator("li").evaluateAll((items) =>
    items.map((item) => item.getAttribute("data-testid") ?? ""),
  );
  expect(orderedIds.indexOf(rowATestId!)).toBeLessThan(orderedIds.indexOf(rowBTestId!));
  const firstSupportIndex = orderedIds.findIndex((id) => id.startsWith("weekly-item-support-"));
  expect(orderedIds.indexOf(rowBTestId!)).toBeLessThan(firstSupportIndex);
  const lastSupportIndex = orderedIds.findLastIndex((id) => id.startsWith("weekly-item-support-"));
  const firstSignalIndex = orderedIds.findIndex((id) => id.startsWith("weekly-item-signal-"));
  if (firstSignalIndex >= 0) expect(firstSignalIndex).toBeGreaterThan(lastSupportIndex);

  const fallbackCount = await supportItems.evaluateAll(
    (items) => items.filter((item) => item.querySelector("p")?.textContent?.trim() === "Support request").length,
  );
  expect(fallbackCount).toBeGreaterThanOrEqual(1);

  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.reload();
    await expect(digest).toBeVisible();
    await expect(rowA).toBeVisible();
    await expect(longSupportRow).toBeVisible();
    const scrollOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(scrollOverflow).toBeLessThanOrEqual(1);
    const itemRows = digest.locator("li");
    const itemCount = await itemRows.count();
    expect(itemCount).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < itemCount; i++) {
      const row = itemRows.nth(i);
      const box = await row.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      const link = row.getByRole("link");
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", "/leader/care/group-demo");
      const linkBox = await link.boundingBox();
      expect(linkBox?.height ?? 0).toBeGreaterThanOrEqual(24);
    }
  }

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("leader-care-timeline")).toBeVisible();
  await page.getByTestId(`follow-up-mark-contacted-${followUpId}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpId}`)).toHaveText("Contacted");
  await page.goto("/leader");
  await expect(page.getByTestId("weekly-digest-group-demo")).toBeVisible();
  const contactedRow = page.getByTestId(rowATestId!);
  await expect(contactedRow).toContainText(titleA);
  await expect(contactedRow).toContainText("Contacted");
  await expect(contactedRow.getByRole("link")).toHaveCount(1);

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("leader-care-timeline")).toBeVisible();
  await page.getByTestId(`follow-up-mark-done-${followUpId}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpId}`)).toHaveText("Done");
  await page.goto("/leader");
  const refreshedDigest = page.getByTestId("weekly-digest-group-demo");
  await expect(refreshedDigest).toBeVisible();
  await expect(page.getByTestId(rowATestId!)).toHaveCount(0);
  await expect(
    refreshedDigest.locator('[data-testid^="weekly-item-follow-up-"]').filter({ hasText: titleB }),
  ).toHaveCount(1);
});

test("weekly digest: pastor follow-up and support mutations refresh the leader list", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const { weekEnd } = hkWeekBounds();
  const dueByWeekEnd = hkYmd(weekEnd - 1);
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const supportMessage = `Weekly support request ${suffix}`;
  const pastorTitle = `E2E weekly pastor ${suffix}`;

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
  await addSupportRequest(page, supportMessage);
  await signOut(page);

  await signIn(page, "pastor");
  const supportCard = page.getByTestId("support-requests");
  await expect(supportCard).toBeVisible();
  const supportItem = supportCard.locator("li").filter({ hasText: supportMessage });
  await expect(supportItem).toHaveCount(1);
  await supportItem.getByRole("button", { name: "Mark resolved" }).click();
  await expect(supportItem).toHaveCount(0);

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  const pastorForm = page.getByTestId("pastor-follow-up-form");
  await pastorForm.locator('input[name="title"]').fill(pastorTitle);
  await pastorForm.locator('input[name="due_at"]').fill(dueByWeekEnd);
  await expect(pastorForm.locator('input[name="share_with_pastor"]')).toBeChecked();
  await pastorForm.getByRole("button", { name: "Add" }).click();
  await expect(
    page.getByTestId("pastor-follow-ups").locator('[data-testid^="follow-up-row-"]').filter({ hasText: pastorTitle }),
  ).toHaveCount(1);
  await signOut(page);

  await signIn(page, "leader");
  const digest = page.getByTestId("weekly-digest-group-demo");
  await expect(digest).toBeVisible();
  const pastorFollowUp = digest.locator('[data-testid^="weekly-item-follow-up-"]').filter({ hasText: pastorTitle });
  await expect(pastorFollowUp).toHaveCount(1);
  await expect(pastorFollowUp).toContainText("Open");
  await expect(pastorFollowUp.getByRole("link")).toHaveAttribute("href", "/leader/care/group-demo");
  await expect(digest).not.toContainText(supportMessage);
});

test("weekly digest: copy produces an English privacy-safe summary for every group", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const { weekStart, weekEnd } = hkWeekBounds();
  const copy = page.getByTestId("copy-weekly-digest");
  await expect(copy).toBeVisible();
  await expect(copy).toHaveText("Copy weekly summary");
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-status")).toHaveText("Copied");

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const range = `${formatHkDate(weekStart)} to ${formatHkDate(weekEnd - 1)}`;
  expect(copied).toContain("Leading Well weekly care summary");
  expect(copied).toContain(range);

  const groupNames = await page
    .getByTestId("group-card")
    .locator("h2")
    .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ""));
  expect(groupNames.length).toBeGreaterThanOrEqual(1);
  let lastIndex = copied.indexOf(range);
  for (const name of groupNames) {
    const index = copied.indexOf(name);
    expect(index, name).toBeGreaterThan(lastIndex);
    lastIndex = index;
  }

  expect(copied).toContain(`${en.care.kinds.follow_up} (`);
  expect(copied).toContain(`${en.care.kinds.support_request} (`);
  expect(copied).toContain("/leader/care/group-demo");
  expect(copied).not.toContain("Check in with Ben after two missed meetings");
  expect(copied).not.toContain("I feel under-equipped to support a member walking through grief.");
  expect(copied).toContain("- Safety concern");
  expect(copied).not.toContain("ev-");
  for (const secret of [
    "Some days I feel hopeless",
    "wrestling with doubt",
    "I don't want to live",
    "Ka Yan",
    "Hospital visit follow-up",
    "After-group note",
    "Send study guide to Grace",
  ]) {
    expect(copied).not.toContain(secret);
  }
});

test("weekly digest: copies weekly digest using zh-Hant labels without raw text", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "zh-Hant", url: "http://localhost" }]);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(page.getByTestId("copy-weekly-digest-status")).toHaveText("已複製");

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const rangeLabel = zh.leader.weeklyRange.replace("{start}", "").replace("{end}", "").trim();
  expect(rangeLabel).not.toBe("");
  expect(zh.leader.weeklySummaryTitle).not.toBe(en.leader.weeklySummaryTitle);
  expect(zh.care.kinds.follow_up).not.toBe(en.care.kinds.follow_up);
  expect(zh.care.kinds.support_request).not.toBe(en.care.kinds.support_request);
  expect(copied).toContain(zh.leader.weeklySummaryTitle);
  expect(copied).toContain(rangeLabel);
  expect(copied).toContain(zh.care.kinds.follow_up);
  expect(copied).toContain(zh.care.kinds.support_request);
  expect(copied).toContain(`- ${zh.care.signals.crisis}`);
  expect(copied).toContain("/leader/care/group-demo");
  expect(copied).not.toContain("Check in with Ben after two missed meetings");
  expect(copied).not.toContain("I feel under-equipped to support a member walking through grief.");
  expect(copied).not.toContain("ev-");
});

test("weekly digest: clipboard rejection falls back to textarea copy", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    const original = navigator.clipboard;
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => ({
        writeText: () => Promise.reject(new Error("denied")),
        readText: original?.readText?.bind(original),
      }),
    });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-status")).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-fallback")).toHaveCount(0);

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Leading Well weekly care summary");
  expect(copied).toContain("Tuesday Night Care Group");
});

test("weekly digest: copy failure exposes selectable text and announces guidance", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", { configurable: true, get: () => undefined });
    document.execCommand = () => false;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await expect(copy).toBeVisible();
  await copy.click();

  const status = page.getByTestId("copy-weekly-digest-status");
  await expect(status).toBeVisible();
  await expect(status).toHaveText("Could not copy. Select the text below and copy it.");

  const fallback = page.getByTestId("copy-weekly-digest-fallback");
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveAttribute("readonly", "");
  await expect(fallback).toHaveCount(1);
  await expect(fallback).toBeFocused();
  await expect(page.locator('textarea[aria-hidden="true"]')).toHaveCount(0);
  const value = await fallback.inputValue();
  expect(value).toContain("Leading Well weekly care summary");
  expect(value).toContain("Tuesday Night Care Group");
  expect(value).toContain("- Safety concern");
  expect(value).not.toContain("Ka Yan");
  expect(value).not.toContain("Some days I feel hopeless");

  const selected = await fallback.evaluate(
    (element: HTMLTextAreaElement) => element.selectionStart === 0 && element.selectionEnd === element.value.length,
  );
  expect(selected).toBe(true);
  await expect(copy).toHaveText("Copy weekly summary");
});

test("weekly digest: throwing clipboard getter falls back to successful copy", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    document.execCommand = () => true;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-status")).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-fallback")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("weekly digest: throwing clipboard getter and failing fallback show failure guidance", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    document.execCommand = () => false;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  await page.getByTestId("copy-weekly-digest").click();
  await expect(page.getByTestId("copy-weekly-digest-status")).toHaveText(
    "Could not copy. Select the text below and copy it.",
  );
  await expect(page.getByTestId("copy-weekly-digest-fallback")).toBeVisible();
  await expect(page.getByTestId("copy-weekly-digest-fallback")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("weekly digest: throwing execCommand keeps one fallback textarea focused and selected", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    document.execCommand = () => {
      throw new Error("exec failed");
    };
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  const fallback = page.getByTestId("copy-weekly-digest-fallback");
  await copy.click();
  await expect(fallback).toHaveCount(1);
  await expect(fallback).toBeFocused();
  await expect(page.locator('textarea[aria-hidden="true"]')).toHaveCount(0);
  expect(
    await fallback.evaluate(
      (element: HTMLTextAreaElement) => element.selectionStart === 0 && element.selectionEnd === element.value.length,
    ),
  ).toBe(true);

  await copy.click();
  await expect(fallback).toHaveCount(1);
  await expect(fallback).toBeFocused();
  await expect(page.locator('textarea[aria-hidden="true"]')).toHaveCount(0);
  expect(
    await fallback.evaluate(
      (element: HTMLTextAreaElement) => element.selectionStart === 0 && element.selectionEnd === element.value.length,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("weekly digest: keyboard fallback success keeps focus on the copy control", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    document.execCommand = () => true;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await copy.focus();
  await page.keyboard.press("Enter");
  await expect(copy).toHaveText("Copied");
  await expect(page.getByTestId("copy-weekly-digest-fallback")).toHaveCount(0);
  await expect(copy).toBeFocused();
  expect(errors).toEqual([]);
});

test("weekly digest: keyboard copy failure moves focus to the fallback textarea", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    document.execCommand = () => false;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const copy = page.getByTestId("copy-weekly-digest");
  await copy.focus();
  await page.keyboard.press("Enter");
  const fallback = page.getByTestId("copy-weekly-digest-fallback");
  await expect(fallback).toHaveCount(1);
  await expect(fallback).toBeFocused();
  expect(
    await fallback.evaluate(
      (element: HTMLTextAreaElement) => element.selectionStart === 0 && element.selectionEnd === element.value.length,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
