import { expect, test, type Page } from "@playwright/test";

const CBI_IDS = ["tired", "physically_exhausted", "emotionally_exhausted", "cant_take_it", "worn_out", "weak_illness"] as const;

const CBI_LABELS: Record<(typeof CBI_IDS)[number], string> = {
  tired: "How often do you feel tired?",
  physically_exhausted: "How often are you physically exhausted?",
  emotionally_exhausted: "How often are you emotionally exhausted?",
  cant_take_it: 'How often do you think: "I can\'t take it anymore"?',
  worn_out: "How often do you feel worn out?",
  weak_illness: "How often do you feel weak and susceptible to illness?",
};

async function acceptConsentIfShown(page: Page) {
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
}

test("leader wellbeing check-in, pastor summary and founder export", async ({ page, context, request }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });

  // 1. Leader sees the capacity and sustainability card and submits all six CBI items.
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  await acceptConsentIfShown(page);

  const card = page.getByTestId("wellbeing-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Capacity & sustainability check-in");
  await expect(card.getByTestId("wellbeing-citation")).toContainText("Copenhagen Burnout Inventory");

  for (const id of CBI_IDS) {
    const item = card.getByTestId(`wellbeing-item-${id}`);
    await expect(item).toBeVisible();
    await expect(item).toContainText(CBI_LABELS[id]);
    await item.getByRole("radio", { name: "Always", exact: true }).check();
  }

  const share = card.getByTestId("wellbeing-share-pastor");
  await expect(share).not.toBeChecked();
  await card.getByTestId("wellbeing-submit").click();

  const result = page.getByTestId("wellbeing-result");
  await expect(result).toBeVisible();
  await expect(result).toContainText("100");
  await expect(result).toContainText("not a diagnosis");

  const trend = page.getByTestId("wellbeing-trend");
  await expect(trend).toBeVisible();
  await expect(trend.getByRole("listitem")).toHaveCount(3);
  await expect(trend).toContainText("100");

  const support = page.getByTestId("wellbeing-support");
  await expect(support).toBeVisible();
  await expect(support.getByTestId("wellbeing-support-group")).toHaveValue("group-demo");
  await support.getByRole("button", { name: "I'd like support" }).click();
  await expect(page.getByTestId("wellbeing-support-status")).toContainText(/support/i);

  // 2. Pastor sees only the seeded shared result, not the private ones, and both floors hold.
  await signOut(page);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  await acceptConsentIfShown(page);
  await expect(page.getByTestId("pastor-care-page")).toBeVisible();
  await expect(page.getByTestId("attention-queue")).toContainText("Leader Demo requested support");

  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-care-brief")).toBeVisible();

  const pastorWellbeing = page.getByTestId("pastor-wellbeing-card");
  await expect(pastorWellbeing).toBeVisible();
  const shared = pastorWellbeing.getByTestId("pastor-wellbeing-shared");
  await expect(shared).toContainText("Score 50");
  await expect(shared).toContainText("Shared by leader");
  await expect(shared).not.toContainText("100");
  await expect(shared).not.toContainText("75");
  await expect(pastorWellbeing).not.toContainText("100");
  await expect(pastorWellbeing).not.toContainText("75");

  const aggregate = pastorWellbeing.getByTestId("pastor-wellbeing-aggregate");
  await expect(aggregate).toContainText("at least 5 leaders");
  await expect(aggregate).toContainText("(currently 1)");

  const growth = page.getByTestId("pastor-growth-card");
  await expect(growth).toBeVisible();
  await expect(growth).toContainText("at least 3 shared member check-ins");
  await expect(growth).toContainText("(currently 2)");

  // 3. Founder sees the named church row and downloads the de-identified partner CSV.
  await signOut(page);
  await page.getByTestId("demo-operator").click();
  await page.waitForURL(/\/ops\/pilot/);

  const section = page.getByTestId("ops-wellbeing-section");
  await expect(section).toBeVisible();
  const row = section.getByTestId("ops-wellbeing-church-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Grace Community Church (demo)");
  await expect(row).toContainText("Hidden until at least 5 leaders respond (currently 1)");
  await expect(row).not.toContainText("Leader Demo");
  await expect(row).not.toContainText("leader@example.org");

  const exportLink = section.getByTestId("ops-wellbeing-export");
  await expect(exportLink).toBeVisible();
  await expect(exportLink).toHaveAttribute("href", "/api/ops/pilot/wellbeing-export");

  const response = await page.request.get("/api/ops/pilot/wellbeing-export");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect(response.headers()["content-disposition"]).toContain("attachment");
  const csv = await response.text();
  expect(csv).toContain("metric,value,respondents,suppressed");
  for (const secret of [
    "Grace Community Church",
    "church-demo",
    "Leader Demo",
    "May Chan",
    "example.org",
    "user-leader",
  ]) {
    expect(csv).not.toContain(secret);
  }

  const anonymous = await request.get("/api/ops/pilot/wellbeing-export");
  expect(anonymous.status()).toBe(404);
});
