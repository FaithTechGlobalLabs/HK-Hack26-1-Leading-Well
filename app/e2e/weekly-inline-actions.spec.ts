import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const PORT = Number(process.env.E2E_PORT ?? 3100);
const ORIGIN = `http://localhost:${PORT}`;
const DEMO_FILE = path.join(os.tmpdir(), `care-group-e2e-${PORT}.json`);

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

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

function storedEvidence(): Array<Record<string, unknown>> {
  const db = JSON.parse(fs.readFileSync(DEMO_FILE, "utf8")) as {
    evidence: Array<Record<string, unknown>>;
  };
  return db.evidence;
}

function guidedFollowUps(dedupeKey: string) {
  return storedEvidence().filter((e) => e.kind === "follow_up" && e.dedupeKey === dedupeKey);
}

async function signInLeader(page: Page, context: { addCookies: (cookies: { name: string; value: string; url: string }[]) => Promise<void> }) {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-gate")).toHaveCount(0);
  }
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
  return testId!.replace("follow-up-row-", "");
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("inline follow-up confirmation is one click, zero typing, no navigation, and persists", async ({
      page,
      context,
    }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      await signInLeader(page, context);
      const { weekEnd } = hkWeekBounds();
      const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const title = `Inline confirm ${suffix}`;
      await page.goto("/leader/care/group-demo");
      const id = await addLeaderFollowUp(page, title, hkYmd(weekEnd - 1));
      await page.goto("/leader");

      const row = page.getByTestId(`weekly-item-follow-up-${id}`);
      await expect(row).toBeVisible();
      await expect(row).toContainText(title);
      await expect(row.locator("input, textarea")).toHaveCount(0);
      await expect(row.getByTestId(`weekly-outreach-confirmed-${id}`)).toHaveCount(0);
      const links = await row.locator("a").evaluateAll((items) =>
        items.map((a) => ({ label: a.textContent?.trim() ?? "", href: a.getAttribute("href") ?? "" })),
      );
      expect(links).toEqual([{ label: "Open group care", href: "/leader/care/group-demo" }]);

      await row.getByTestId(`weekly-confirm-${id}`).click();
      await expect(row.getByTestId(`weekly-outreach-confirmed-${id}`)).toBeVisible();
      await expect(row.getByTestId(`weekly-confirm-${id}`)).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe("/leader");
      expect(await row.locator("input, textarea").count()).toBe(0);
      expect(await row.locator("a").count()).toBe(1);

      await page.reload();
      const reloadedRow = page.getByTestId(`weekly-item-follow-up-${id}`);
      await expect(reloadedRow.getByTestId(`weekly-outreach-confirmed-${id}`)).toBeVisible();
      await expect(reloadedRow.getByTestId(`weekly-confirm-${id}`)).toHaveCount(0);
      const stored = storedEvidence().find((e) => e.id === id);
      expect(typeof stored?.outreachConfirmedAt).toBe("string");
      expect(pageErrors).toEqual([]);
    });

    test("guided follow-up creation from signal and support rows is labelled create follow-up and dedupes", async ({
      page,
      context,
    }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      await signInLeader(page, context);
      const { weekStart } = hkWeekBounds();
      const weekStartIso = new Date(weekStart).toISOString();
      await page.goto("/leader");
      const digest = page.getByTestId("weekly-digest-group-demo");
      await expect(digest).toBeVisible();

      const crisisRow = digest.getByTestId("weekly-item-signal-crisis");
      await expect(crisisRow).toBeVisible();
      const guidedSignal = crisisRow.getByTestId("weekly-guided-create-signal-crisis");
      await expect(guidedSignal).toHaveText("Create follow-up");
      await expect(crisisRow.locator('[data-testid^="weekly-confirm-"]')).toHaveCount(0);
      await guidedSignal.click({ clickCount: 2 });
      await expect(crisisRow.getByTestId("weekly-guided-created-signal-crisis")).toBeVisible();
      const signalKey = `weekly-guided-follow-up:group-demo:signal:crisis:${weekStartIso}`;
      expect(guidedFollowUps(signalKey)).toHaveLength(1);

      const supportRow = digest.locator('[data-testid^="weekly-item-support-"]').first();
      await expect(supportRow).toBeVisible();
      const supportTestId = await supportRow.getAttribute("data-testid");
      const supportId = supportTestId!.replace("weekly-item-support-", "");
      const guidedSupport = supportRow.getByTestId(`weekly-guided-create-support-${supportId}`);
      await expect(guidedSupport).toHaveText("Create follow-up");
      await expect(supportRow.locator('[data-testid^="weekly-confirm-"]')).toHaveCount(0);
      await expect(supportRow.getByTestId(`weekly-script-support-${supportId}`)).toBeAttached();
      await guidedSupport.click();
      await expect(supportRow.getByTestId(`weekly-guided-created-support-${supportId}`)).toBeVisible();
      const supportKey = `weekly-guided-follow-up:group-demo:support:${supportId}:${weekStartIso}`;
      expect(guidedFollowUps(supportKey)).toHaveLength(1);
      expect(pageErrors).toEqual([]);
    });

    test("outreach script opens in one click and copies without any member name", async ({ page, context }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
      await signInLeader(page, context);
      const { weekEnd } = hkWeekBounds();
      const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const title = `Check in with Ben ${suffix}`;
      await page.goto("/leader/care/group-demo");
      const id = await addLeaderFollowUp(page, title, hkYmd(weekEnd - 1));
      await page.goto("/leader");

      const row = page.getByTestId(`weekly-item-follow-up-${id}`);
      const details = row.getByTestId(`weekly-script-follow_up-${id}`);
      await expect(details).toBeAttached();
      await details.locator("summary").click();
      const script = (await details.locator("p").first().textContent())?.trim() ?? "";
      expect(script.length).toBeGreaterThan(20);
      expect(script).not.toContain("Ben");
      expect(script).not.toContain(title);
      expect(script).not.toMatch(/[\u2013\u2014]/);
      await expect(details.locator("p").first()).toBeVisible();
      const copy = details.getByTestId(`weekly-script-copy-follow_up-${id}`);
      await expect(copy).toBeVisible();
      await copy.click();
      await expect(row.getByTestId(`weekly-script-copy-follow_up-${id}-status`)).toHaveText("Copied");
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 5000 })
        .toBe(script);
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied.length).toBeGreaterThan(0);
      expect(copied).not.toContain("Ben");
      expect(copied).not.toContain(title);
      expect(pageErrors).toEqual([]);
    });

    test("crisis signal row keeps its styling and helpline script after guided creation", async ({ page, context }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      await signInLeader(page, context);
      await page.goto("/leader");
      const digest = page.getByTestId("weekly-digest-group-demo");
      const crisisRow = digest.getByTestId("weekly-item-signal-crisis");
      await expect(crisisRow).toBeVisible();
      await expect(crisisRow.locator('[data-testid^="weekly-confirm-"]')).toHaveCount(0);
      const primary = crisisRow.locator("p").first();
      await expect(primary).toHaveText("Safety concern");
      await expect(primary).toHaveClass(/text-destructive/);
      const scriptDetails = crisisRow.getByTestId("weekly-script-signal-crisis");
      const scriptText = await scriptDetails.textContent();
      expect(scriptText).toContain("999");
      expect(scriptText).toContain("2389 2222");
      expect(scriptText).toContain("pastor");

      await crisisRow.getByTestId("weekly-guided-create-signal-crisis").click();
      await expect(crisisRow.getByTestId("weekly-guided-created-signal-crisis")).toBeVisible();
      await page.reload();
      const reloadedCrisis = page.getByTestId("weekly-digest-group-demo").getByTestId("weekly-item-signal-crisis");
      await expect(reloadedCrisis).toBeVisible();
      await expect(reloadedCrisis.locator("p").first()).toHaveClass(/text-destructive/);
      await expect(reloadedCrisis.locator('[data-testid^="weekly-confirm-"]')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    });

    test("zero page errors and no horizontal overflow on the leader page", async ({ page, context }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      await signInLeader(page, context);
      await page.goto("/leader");
      await expect(page.getByTestId("weekly-digest-group-demo")).toBeVisible();
      const overflow = () =>
        page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(await overflow()).toBeLessThanOrEqual(0);
      const script = page.locator('[data-testid^="weekly-script-"] summary').first();
      if (await script.count()) {
        await script.click();
        expect(await overflow()).toBeLessThanOrEqual(0);
      }
      expect(pageErrors).toEqual([]);
    });
  });
}

test("blank care note and follow-up forms save with generated default titles", async ({ page, context }) => {
  await signInLeader(page, context);
  await page.goto("/leader/care/group-demo");
  const timeline = page.getByTestId("leader-care-timeline");
  await expect(timeline).toBeVisible();
  const careNotesBefore = await timeline.locator("li").filter({ hasText: /Care note \(/ }).count();
  const followUpsBefore = await timeline
    .locator('[data-testid^="follow-up-row-"]')
    .filter({ hasText: /Follow-up \(/ })
    .count();

  const noteForm = page.getByTestId("leader-care-note-form");
  await noteForm.getByRole("button", { name: "Add" }).click();
  await expect(noteForm.getByRole("alert")).toHaveCount(0);
  await expect(timeline.locator("li").filter({ hasText: /Care note \(/ })).toHaveCount(careNotesBefore + 1);

  const followUpForm = page.getByTestId("leader-follow-up-form");
  await expect(followUpForm.locator('input[name="due_at"]')).not.toHaveValue("");
  await followUpForm.getByRole("button", { name: "Add" }).click();
  await expect(followUpForm.getByRole("alert")).toHaveCount(0);
  await expect(
    timeline.locator('[data-testid^="follow-up-row-"]').filter({ hasText: /Follow-up \(/ }),
  ).toHaveCount(followUpsBefore + 1);
});
