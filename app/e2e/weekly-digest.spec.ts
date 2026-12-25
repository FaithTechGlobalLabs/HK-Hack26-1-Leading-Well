import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

async function signInAsLeader(page: Page, context: BrowserContext) {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
  await page.getByTestId("group-card").first().waitFor();
}

async function createGroup(page: Page, name: string): Promise<{ card: Locator; groupId: string }> {
  await page.locator("#group-name").fill(name);
  await page.getByRole("button", { name: "Create group" }).click();
  const card = page.getByTestId("group-card").filter({ hasText: name });
  try {
    await card.waitFor({ state: "visible", timeout: 5000 });
  } catch {
    await page.reload();
    await card.waitFor({ state: "visible" });
  }
  const href = await card.getByTestId("open-care-hub").getAttribute("href");
  expect(href).toBeTruthy();
  const groupId = href!.replace("/leader/care/", "");
  return { card, groupId };
}

test("leader weekly action list renders seeded digest items, signals and links", async ({ page, context }) => {
  await signInAsLeader(page, context);

  const digest = page.getByTestId("weekly-digest-group-demo");
  await expect(digest).toBeVisible();
  await expect(digest.getByRole("heading", { name: "This week" })).toBeVisible();
  const range = page.getByTestId("weekly-range-group-demo");
  await expect(range).toBeVisible();
  await expect(range).toContainText(" to ");
  await expect(page.getByTestId("weekly-list-group-demo")).toBeVisible();

  const followUp = page.getByTestId("weekly-item-follow-up-ev-followup-1");
  await expect(followUp).toBeVisible();
  await expect(followUp).toContainText("Check in with Ben after two missed meetings");
  await expect(followUp).toContainText("Open");
  await expect(followUp).toContainText("Due ");
  await expect(followUp.getByRole("link", { name: "Open group care" })).toHaveCount(1);
  await expect(followUp.getByRole("link", { name: "Open group care" })).toHaveAttribute("href", "/leader/care/group-demo");

  const support = page.getByTestId("weekly-item-support-ev-support-1");
  await expect(support).toBeVisible();
  await expect(support).toContainText("I feel under-equipped to support a member walking through grief.");
  await expect(support).toContainText("Support request");
  await expect(support.getByRole("link", { name: "Open group care" })).toHaveCount(1);
  await expect(support.getByRole("link", { name: "Open group care" })).toHaveAttribute("href", "/leader/care/group-demo");

  await expect(page.getByTestId("weekly-item-signal-crisis")).toContainText("Safety concern");
  await expect(page.getByTestId("weekly-item-signal-support_request")).toContainText("Leader support request");
  await expect(page.getByTestId("weekly-item-signal-overdue_follow_ups")).toHaveCount(0);

  for (const hidden of ["wrestling with doubt", "Some days I feel hopeless", "leader@example.org"]) {
    await expect(digest).not.toContainText(hidden);
  }

  const seededCard = page.getByTestId("group-card").filter({ hasText: "Tuesday Night Care Group" });
  await expect(seededCard).toBeVisible();
  await expect(seededCard.getByTestId("care-snapshot")).toBeVisible();
  await expect(seededCard.getByTestId("open-care-hub")).toBeVisible();
});

test("weekly digest renders per-group empty state, ordered items and support fallback", async ({ page, context }) => {
  await signInAsLeader(page, context);

  // (a) A fresh group with no evidence or other items renders the muted empty state with no range or list.
  const emptyName = `Weekly empty ${Date.now()}`;
  const { card: emptyCard, groupId: emptyId } = await createGroup(page, emptyName);
  const emptySection = emptyCard.getByTestId(`weekly-digest-${emptyId}`);
  await expect(emptySection).toBeVisible();
  await expect(emptySection.getByRole("heading", { name: "This week" })).toBeVisible();
  await expect(emptyCard.getByTestId(`weekly-empty-${emptyId}`)).toBeVisible();
  await expect(emptyCard.getByTestId(`weekly-empty-${emptyId}`)).toHaveText("No actions this week.");
  await expect(emptyCard.getByTestId(`copy-digest-${emptyId}`)).toHaveCount(0);
  await expect(emptyCard.getByTestId(`weekly-range-${emptyId}`)).toHaveCount(0);
  await expect(emptyCard.getByTestId(`weekly-list-${emptyId}`)).toHaveCount(0);
  await expect(emptyCard.getByTestId("care-snapshot")).toBeVisible();
  const order = await emptyCard.evaluate((el, gid) => {
    const snapshot = el.querySelector('[data-testid="care-snapshot"]');
    const section = el.querySelector(`[data-testid="weekly-digest-${gid}"]`);
    const noSeasons = Array.from(el.querySelectorAll("p")).find((p) => p.textContent?.trim() === "No seasons yet.");
    if (!snapshot || !section || !noSeasons) return null;
    return {
      afterSnapshot: Boolean(snapshot.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING),
      beforeSeasons: Boolean(section.compareDocumentPosition(noSeasons) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  }, emptyId);
  expect(order).toEqual({ afterSnapshot: true, beforeSeasons: true });

  // (b) A second fresh group gets a blank support request and a long overdue follow-up.
  const orderName = `Weekly order ${Date.now()}`;
  const { groupId: orderId } = await createGroup(page, orderName);
  await page.goto(`/leader/care/${orderId}`);

  const supportForm = page.getByTestId("support-request-form");
  await supportForm.locator("textarea").fill("");
  await supportForm.getByRole("button").click();
  await expect(page.getByTestId("support-request-status").locator("li")).toHaveCount(1);

  const longTitle = `Weekly order long title ${Date.now()} for wrapping digest item with extra words to check`;
  expect(longTitle.length).toBeGreaterThanOrEqual(80);
  expect(longTitle.length).toBeLessThanOrEqual(120);
  const followForm = page.getByTestId("leader-follow-up-form");
  await followForm.locator('input[name="title"]').fill(longTitle);
  await followForm.locator('input[name="due_at"]').fill("2020-01-15");
  await followForm.locator('input[name="share_with_pastor"]').check();
  await followForm.getByRole("button", { name: "Add" }).click();
  const row = page.locator('[data-testid^="follow-up-row-"]').filter({ hasText: longTitle });
  await expect(row).toHaveCount(1);
  const rowTestId = await row.getAttribute("data-testid");
  expect(rowTestId).toContain("follow-up-row-");
  const followUpId = rowTestId!.replace("follow-up-row-", "");

  // (c) The order group lists follow-up, then support request, then support_request signal; overdue signal is suppressed.
  await page.goto("/leader");
  const digest = page.getByTestId(`weekly-digest-${orderId}`);
  await expect(digest).toBeVisible();
  const range = page.getByTestId(`weekly-range-${orderId}`);
  await expect(range).toBeVisible();
  await expect(range).toContainText(" to ");
  await expect(page.getByTestId(`weekly-empty-${orderId}`)).toHaveCount(0);
  const list = page.getByTestId(`weekly-list-${orderId}`);
  await expect(list).toBeVisible();
  const itemTestIds = await list.locator("li").evaluateAll((els) => els.map((el) => el.getAttribute("data-testid") ?? ""));
  expect(itemTestIds).toHaveLength(3);
  expect(itemTestIds[0]).toMatch(/^weekly-item-follow-up-/);
  expect(itemTestIds[1]).toMatch(/^weekly-item-support-/);
  expect(itemTestIds[2]).toBe("weekly-item-signal-support_request");
  await expect(digest.getByTestId("weekly-item-signal-overdue_follow_ups")).toHaveCount(0);

  const followItem = page.getByTestId(`weekly-item-follow-up-${followUpId}`);
  await expect(followItem).toBeVisible();
  await expect(followItem).toContainText(longTitle);
  await expect(followItem).toContainText("Open");
  await expect(followItem).toContainText("Due ");
  await expect(followItem.getByRole("link", { name: "Open group care" })).toHaveCount(1);
  await expect(followItem.getByRole("link", { name: "Open group care" })).toHaveAttribute("href", `/leader/care/${orderId}`);

  const supportItems = digest.locator('[data-testid^="weekly-item-support-"]');
  await expect(supportItems).toHaveCount(1);
  await expect(supportItems.first()).toContainText("Support request");
  await expect(supportItems.first().getByRole("link", { name: "Open group care" })).toHaveCount(1);
  await expect(supportItems.first().getByRole("link", { name: "Open group care" })).toHaveAttribute(
    "href",
    `/leader/care/${orderId}`,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await digest.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  await expect(followItem).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });

  // (d) Resolving the support request removes its row and signal, leaving the follow-up and week range.
  await page.goto(`/leader/care/${orderId}`);
  const status = page.getByTestId("support-request-status");
  await expect(status.locator("li")).toHaveCount(1);
  await status.locator("li").getByRole("button").click();
  await expect(status.locator("li")).toHaveCount(0);

  await page.goto("/leader");
  const resolvedDigest = page.getByTestId(`weekly-digest-${orderId}`);
  await expect(resolvedDigest.locator('[data-testid^="weekly-item-support-"]')).toHaveCount(0);
  await expect(resolvedDigest.getByTestId("weekly-item-signal-support_request")).toHaveCount(0);
  const remainingItems = resolvedDigest.getByTestId(`weekly-list-${orderId}`).locator("li");
  await expect(remainingItems).toHaveCount(1);
  await expect(remainingItems.first()).toHaveAttribute("data-testid", `weekly-item-follow-up-${followUpId}`);
  await expect(page.getByTestId(`weekly-range-${orderId}`)).toBeVisible();
});

test("leader and pastor follow-up changes refresh the weekly digest on next render", async ({ page, context }) => {
  await signInAsLeader(page, context);

  // (a) Fresh group owned by demo-leader.
  const groupName = `Weekly flow ${Date.now()}`;
  const { groupId } = await createGroup(page, groupName);

  // (b) Leader creates a shared follow-up.
  await page.goto(`/leader/care/${groupId}`);
  const leaderTitle = `Leader digest ${Date.now()}`;
  const leaderForm = page.getByTestId("leader-follow-up-form");
  await leaderForm.locator('input[name="title"]').fill(leaderTitle);
  await leaderForm.locator('input[name="due_at"]').fill("2020-02-01");
  await leaderForm.locator('input[name="share_with_pastor"]').check();
  await leaderForm.getByRole("button", { name: "Add" }).click();
  const leaderRow = page.locator('[data-testid^="follow-up-row-"]').filter({ hasText: leaderTitle });
  await expect(leaderRow).toHaveCount(1);
  const leaderRowTestId = await leaderRow.getAttribute("data-testid");
  expect(leaderRowTestId).toContain("follow-up-row-");
  const followUpA = leaderRowTestId!.replace("follow-up-row-", "");

  // (c) /leader shows the new item as Open with the overdue signal suppressed.
  await page.goto("/leader");
  let digest = page.getByTestId(`weekly-digest-${groupId}`);
  await expect(digest).toBeVisible();
  const itemA = digest.getByTestId(`weekly-item-follow-up-${followUpA}`);
  await expect(itemA).toBeVisible();
  await expect(itemA).toContainText(leaderTitle);
  await expect(itemA).toContainText("Open");
  await expect(itemA).toContainText("Due ");
  await expect(itemA.getByRole("link", { name: "Open group care" })).toHaveAttribute("href", `/leader/care/${groupId}`);
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toHaveCount(0);
  await expect(digest.getByTestId(`weekly-range-${groupId}`)).toBeVisible();
  await expect(digest.getByTestId("weekly-item-signal-overdue_follow_ups")).toHaveCount(0);

  // (d) Leader marks contacted, then done; the last item removal shows the empty state.
  await page.goto(`/leader/care/${groupId}`);
  await page.getByTestId(`follow-up-mark-contacted-${followUpA}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpA}`)).toHaveText("Contacted");
  await page.goto("/leader");
  digest = page.getByTestId(`weekly-digest-${groupId}`);
  const contactedA = digest.getByTestId(`weekly-item-follow-up-${followUpA}`);
  await expect(contactedA).toBeVisible();
  await expect(contactedA).toContainText("Contacted");
  await expect(contactedA).toContainText("Due ");

  await page.goto(`/leader/care/${groupId}`);
  await page.getByTestId(`follow-up-mark-done-${followUpA}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpA}`)).toHaveText("Done");
  await page.goto("/leader");
  digest = page.getByTestId(`weekly-digest-${groupId}`);
  await expect(digest.getByTestId(`weekly-item-follow-up-${followUpA}`)).toHaveCount(0);
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toBeVisible();
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toHaveText("No actions this week.");
  await expect(digest.getByTestId(`weekly-list-${groupId}`)).toHaveCount(0);
  await expect(digest.getByTestId(`weekly-range-${groupId}`)).toHaveCount(0);
  await expect(digest.getByTestId(`copy-digest-${groupId}`)).toHaveCount(0);

  // (e) Pastor creates a shared follow-up in the same group and marks it contacted.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
  await page.goto(`/pastor/care/${groupId}`);
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  const pastorFollowUps = page.getByTestId("pastor-follow-ups");
  await expect(pastorFollowUps).toBeVisible();
  const pastorTitle = `Pastor digest ${Date.now()}`;
  const pastorForm = pastorFollowUps.getByTestId("pastor-follow-up-form");
  await pastorForm.locator('input[name="title"]').fill(pastorTitle);
  await pastorForm.locator('input[name="due_at"]').fill("2020-02-02");
  await expect(pastorForm.locator('input[name="share_with_pastor"]')).toBeChecked();
  await pastorForm.getByRole("button", { name: "Add" }).click();
  const pastorRow = pastorFollowUps.locator('[data-testid^="follow-up-row-"]').filter({ hasText: pastorTitle });
  await expect(pastorRow).toHaveCount(1);
  const pastorRowTestId = await pastorRow.getAttribute("data-testid");
  expect(pastorRowTestId).toContain("follow-up-row-");
  const followUpB = pastorRowTestId!.replace("follow-up-row-", "");
  await pastorFollowUps.getByTestId(`follow-up-mark-contacted-${followUpB}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpB}`)).toHaveText("Contacted");

  // (f) Leader sees the pastor-created item as Contacted, then marks it done.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
  digest = page.getByTestId(`weekly-digest-${groupId}`);
  await expect(digest).toBeVisible();
  const itemB = digest.getByTestId(`weekly-item-follow-up-${followUpB}`);
  await expect(itemB).toBeVisible();
  await expect(itemB).toContainText(pastorTitle);
  await expect(itemB).toContainText("Contacted");
  await expect(itemB).toContainText("Due ");
  await expect(itemB.getByRole("link", { name: "Open group care" })).toHaveAttribute("href", `/leader/care/${groupId}`);
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toHaveCount(0);
  await expect(digest.getByTestId(`weekly-range-${groupId}`)).toBeVisible();
  await expect(digest.getByTestId("weekly-item-signal-overdue_follow_ups")).toHaveCount(0);

  await page.goto(`/leader/care/${groupId}`);
  await page.getByTestId(`follow-up-mark-done-${followUpB}`).click();
  await expect(page.getByTestId(`follow-up-status-${followUpB}`)).toHaveText("Done");
  await page.goto("/leader");
  digest = page.getByTestId(`weekly-digest-${groupId}`);
  await expect(digest.getByTestId(`weekly-item-follow-up-${followUpB}`)).toHaveCount(0);
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toBeVisible();
  await expect(digest.getByTestId(`weekly-empty-${groupId}`)).toHaveText("No actions this week.");
  await expect(digest.getByTestId(`copy-digest-${groupId}`)).toHaveCount(0);
});

test("leader copies the weekly digest as an English plain-text summary", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInAsLeader(page, context);

  const digest = page.getByTestId("weekly-digest-group-demo");
  await expect(digest).toBeVisible();
  const copyButton = page.getByTestId("copy-digest-group-demo");
  await expect(copyButton).toBeVisible();
  await expect(copyButton).toHaveText("Copy summary");
  await expect(copyButton).toHaveAccessibleName("Copy summary as plain text");

  await copyButton.click();
  await expect(page.getByTestId("copy-digest-status-group-demo")).toHaveText("Copied to clipboard");
  await expect(page.getByTestId("copy-digest-text-group-demo")).toHaveCount(0);

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Tuesday Night Care Group");
  expect(copied).toMatch(/This week \(\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\)/);
  expect(copied).toContain("Follow-up (Open), due ");
  expect(copied).toContain("Check in with Ben after two missed meetings");
  expect(copied).toContain("Support request (");
  expect(copied).toContain("I feel under-equipped to support a member walking through grief.");
  expect(copied).toContain("Signal: Safety concern");
  expect(copied).toContain("Signal: Leader support request");
  for (const hidden of [
    "wrestling with doubt",
    "Some days I feel hopeless",
    "leader@example.org",
    "ev-followup-1",
    "ev-support-1",
    "ev-checkin-anon-1",
  ]) {
    expect(copied).not.toContain(hidden);
  }
});

test("weekly digest copy falls back to selectable text when clipboard access fails", async ({ page, context }) => {
  await signInAsLeader(page, context);

  await page.evaluate(() => {
    if (navigator.clipboard) {
      Object.defineProperty(navigator.clipboard, "writeText", {
        configurable: true,
        value: () => Promise.reject(new Error("clipboard blocked")),
      });
    }
    document.execCommand = () => false;
  });

  await page.getByTestId("copy-digest-group-demo").click();

  await expect(page.getByTestId("copy-digest-status-group-demo")).toHaveText(
    "Could not copy automatically. Select the text below and copy it manually.",
  );
  const summary = page.getByTestId("copy-digest-text-group-demo");
  await expect(summary).toBeVisible();
  await expect(summary).toHaveAttribute("readonly", "");
  const value = await summary.inputValue();
  expect(value).toContain("Tuesday Night Care Group");
  expect(value).toMatch(/This week \(\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\)/);
  expect(value).toContain("Check in with Ben after two missed meetings");
  expect(value).toContain("I feel under-equipped to support a member walking through grief.");
  expect(value).toContain("Signal: Safety concern");
  expect(value).toContain("Signal: Leader support request");
  expect(value).not.toContain("wrestling with doubt");
  expect(value).not.toContain("Some days I feel hopeless");

  await summary.focus();
  const selection = await summary.evaluate((el) => {
    const area = el as HTMLTextAreaElement;
    return { start: area.selectionStart, end: area.selectionEnd, length: area.value.length };
  });
  expect(selection.start).toBe(0);
  expect(selection.end).toBe(selection.length);
});
