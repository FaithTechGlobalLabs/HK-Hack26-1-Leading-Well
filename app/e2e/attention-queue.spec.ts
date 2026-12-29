import { expect, test, type Page } from "@playwright/test";

const DAY = 24 * 60 * 60 * 1000;

function futureYmd(days = 5) {
  return new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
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

test("attention queue: seeded items, reasons, links, ordering and redaction", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "pastor");

  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  const queue = page.getByTestId("attention-queue");
  await expect(queue).toBeVisible();
  await expect(queue.getByRole("heading", { level: 2, name: "Attention queue" })).toBeVisible();
  await expect(queue).toContainText(
    "Groups and shared follow-ups across your church, ranked by urgency with a deterministic reason for each item.",
  );
  await expect(queue.getByTestId("attention-empty")).toHaveCount(0);
  const list = queue.getByTestId("attention-queue-list");
  await expect(list).toBeVisible();

  const ids = await list.locator("li").evaluateAll((items) =>
    items.map((item) => item.getAttribute("data-testid") ?? ""),
  );
  const groupDemoIndex = ids.indexOf("attention-item-group-group-demo");
  const seededFollowUpIndex = ids.indexOf("attention-item-follow-up-ev-followup-1");
  const groupTwoIndex = ids.indexOf("attention-item-group-group-demo-2");
  expect(groupDemoIndex).toBeGreaterThanOrEqual(0);
  expect(seededFollowUpIndex).toBeGreaterThan(groupDemoIndex);
  expect(groupTwoIndex).toBeGreaterThan(seededFollowUpIndex);

  const groupDemo = page.getByTestId("attention-item-group-group-demo");
  await expect(groupDemo).toContainText("Tuesday Night Care Group");
  await expect(groupDemo).toContainText("Crisis");
  await expect(groupDemo).toContainText("Safety concern");
  await expect(groupDemo.getByTestId("attention-link-group-group-demo")).toHaveAttribute(
    "href",
    "/pastor/care/group-demo",
  );

  const seededFollowUp = page.getByTestId("attention-item-follow-up-ev-followup-1");
  await expect(seededFollowUp).toContainText("Check in with Ben after two missed meetings");
  await expect(seededFollowUp).toContainText("Tuesday Night Care Group ·");
  await expect(seededFollowUp).toContainText(/[A-Z][a-z]{2} \d{1,2}, \d{4}/);
  await expect(seededFollowUp).toContainText("Overdue follow-up");
  await expect(seededFollowUp).toContainText("Crisis");
  const seededLink = seededFollowUp.getByRole("link");
  await expect(seededLink).toHaveCount(1);
  await expect(seededLink).toHaveAttribute("href", "/pastor/care/group-demo");
  await expect(seededLink).toHaveText("Open group care");

  const groupTwo = page.getByTestId("attention-item-group-group-demo-2");
  await expect(groupTwo).toContainText("Friday Women's Group");
  await expect(groupTwo).toContainText("Steady");
  await expect(groupTwo).toContainText("No active warning signals");
  await expect(groupTwo.getByTestId("attention-link-group-group-demo-2")).toHaveAttribute(
    "href",
    "/pastor/care/group-demo-2",
  );

  const itemCount = await list.locator("li").count();
  expect(itemCount).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < itemCount; i++) {
    const item = list.locator("li").nth(i);
    const links = item.getByRole("link");
    await expect(links).toHaveCount(1);
    await expect(links).toHaveAttribute("href", /^\/pastor\/care\/[^/]+$/);
    await expect(links).toHaveText("Open group care");
  }

  const queueText = await queue.innerText();
  for (const secret of [
    "Some days I feel hopeless",
    "wrestling with doubt",
    "I don't want to live",
    "Ka Yan",
    "Hospital visit follow-up",
    "Send study guide to Grace",
    "Welcome call to new member",
    "I feel under-equipped to support a member walking through grief.",
  ]) {
    expect(queueText).not.toContain(secret);
  }
  expect(queueText).not.toMatch(/avg|average|themes|check-ins/i);
});

test("attention queue: shared follow-up appears, unshared stays hidden, and suppressed group exposes no stats", async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "leader");

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const dueYmd = futureYmd();
  const suppressedGroupName = `Attention suppressed ${suffix}`;
  const unsharedTitle = `Unshared queue follow-up ${suffix}`;
  const sharedTitle = `Shared queue follow-up ${suffix}`;

  await page.locator("#group-name").fill(suppressedGroupName);
  await page.getByRole("button", { name: "Create group" }).click();
  const newCard = page.getByTestId("group-card").filter({ hasText: suppressedGroupName });
  await expect(newCard).toHaveCount(1);
  const careLink = newCard.getByTestId("open-care-hub");
  const careHref = await careLink.getAttribute("href");
  expect(careHref).toMatch(/^\/leader\/care\/[^/]+$/);
  const suppressedGroupId = careHref!.split("/").pop()!;
  await careLink.click();
  await page.waitForURL(new RegExp(`/leader/care/${suppressedGroupId}$`));
  await expect(page.getByTestId("care-brief")).toBeVisible();

  await page.getByTestId("pulse-submit").click();
  await expect(page.getByTestId("pulse-result")).toContainText("Thank you");

  const leaderForm = page.getByTestId("leader-follow-up-form");
  await expect(leaderForm.locator('input[name="share_with_pastor"]')).not.toBeChecked();
  await leaderForm.locator('input[name="title"]').fill(unsharedTitle);
  await leaderForm.locator('input[name="due_at"]').fill(dueYmd);
  await leaderForm.getByRole("button", { name: "Add" }).click();
  await expect(
    page
      .getByTestId("leader-care-timeline")
      .locator('[data-testid^="follow-up-row-"]')
      .filter({ hasText: unsharedTitle }),
  ).toHaveCount(1);
  await signOut(page);

  await signIn(page, "pastor");
  const initialQueue = page.getByTestId("attention-queue");
  await expect(initialQueue).toBeVisible();
  await expect(initialQueue).not.toContainText(unsharedTitle);

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  const pastorForm = page.getByTestId("pastor-follow-up-form");
  await pastorForm.locator('input[name="title"]').fill(sharedTitle);
  await pastorForm.locator('input[name="due_at"]').fill(dueYmd);
  await expect(pastorForm.locator('input[name="share_with_pastor"]')).toBeChecked();
  await pastorForm.getByRole("button", { name: "Add" }).click();
  const followUpRow = page
    .getByTestId("pastor-follow-ups")
    .locator('[data-testid^="follow-up-row-"]')
    .filter({ hasText: sharedTitle });
  await expect(followUpRow).toHaveCount(1);
  const rowTestId = await followUpRow.getAttribute("data-testid");
  const sharedFollowUpId = rowTestId!.replace("follow-up-row-", "");

  await page.goto("/pastor/care");
  const queue = page.getByTestId("attention-queue");
  await expect(queue).toBeVisible();

  const sharedItem = page.getByTestId(`attention-item-follow-up-${sharedFollowUpId}`);
  await expect(sharedItem).toBeVisible();
  await expect(sharedItem).toContainText(sharedTitle);
  await expect(sharedItem).toContainText("Tuesday Night Care Group ·", { ignoreCase: false });
  await expect(sharedItem).toContainText(new Date(`${dueYmd}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));
  await expect(sharedItem).toContainText("Open follow-up");
  await expect(sharedItem).toContainText("Crisis");
  const sharedLink = sharedItem.getByRole("link");
  await expect(sharedLink).toHaveCount(1);
  await expect(sharedLink).toHaveAttribute("href", "/pastor/care/group-demo");

  const itemIds = await queue
    .getByTestId("attention-queue-list")
    .locator("li")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-testid") ?? ""));
  expect(itemIds.indexOf(`attention-item-follow-up-${sharedFollowUpId}`)).toBeGreaterThan(
    itemIds.indexOf("attention-item-group-group-demo"),
  );
  expect(itemIds.indexOf(`attention-item-follow-up-${sharedFollowUpId}`)).toBeLessThan(
    itemIds.indexOf("attention-item-group-group-demo-2"),
  );

  const queueText = await queue.innerText();
  expect(queueText).not.toContain(unsharedTitle);

  const suppressedItem = page.getByTestId(`attention-item-group-${suppressedGroupId}`);
  await expect(suppressedItem).toBeVisible();
  await expect(suppressedItem).toContainText(suppressedGroupName);
  await expect(suppressedItem).toContainText("Steady");
  await expect(suppressedItem).toContainText("No active warning signals");
  const suppressedLink = suppressedItem.getByRole("link");
  await expect(suppressedLink).toHaveCount(1);
  await expect(suppressedLink).toHaveAttribute("href", `/pastor/care/${suppressedGroupId}`);
  const suppressedText = await suppressedItem.innerText();
  expect(suppressedText).not.toMatch(/avg|average|themes|check-ins/i);
  expect(suppressedText).not.toContain(unsharedTitle);
});
