import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

interface StoredEvidence {
  id: string;
  kind: string;
  note?: string | null;
  crisis?: boolean;
  wantsContact?: boolean;
  outreachConfirmedAt?: string | null;
  author?: { role?: string; shareWithLeader?: boolean; shareWithPastor?: boolean };
}

function demoFile(): string {
  return path.join(os.tmpdir(), `care-group-e2e-${process.env.E2E_PORT ?? 3100}.json`);
}

function demoEvidence(): StoredEvidence[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(demoFile(), "utf8")) as { evidence?: StoredEvidence[] };
    return parsed.evidence ?? [];
  } catch {
    return [];
  }
}

test("leader confirms outreach on non-redacted flags, persists across reload, and keeps crisis visibility", async ({
  page,
  context,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });

  const sharedContactNote = "E2E shared contact target 4101";
  const sharedCrisisNote = "I don't want to live";
  const unsharedCrisisNote = "I have no reason to live";

  const waitForRow = async (predicate: (e: StoredEvidence) => boolean): Promise<StoredEvidence> => {
    let found: StoredEvidence | undefined;
    await expect
      .poll(
        () => {
          found = demoEvidence().find(predicate);
          return Boolean(found);
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    if (!found) throw new Error("row not found in demo store");
    return found;
  };

  // 1. Seed three member check-ins through the real member care link.
  await page.goto("/care/demo-care");
  await expect(page.getByTestId("member-care-page")).toBeVisible();
  const pulseForm = page.getByTestId("member-pulse-form");
  await pulseForm.getByTestId("pulse-consent").check();
  await pulseForm.getByTestId("pulse-walk-3").click();
  await pulseForm.getByTestId("pulse-prayer-3").click();
  await pulseForm.getByTestId("pulse-fellowship-3").click();
  await pulseForm.getByTestId("pulse-peace-3").click();

  await pulseForm.getByTestId("pulse-share-name").setChecked(true);
  await pulseForm.getByTestId("pulse-display-name").fill("E2E Member One");
  await pulseForm.getByTestId("pulse-share-pastor").setChecked(false);
  await pulseForm.getByTestId("pulse-wants-contact").setChecked(true);
  await pulseForm.getByTestId("pulse-note").fill(sharedContactNote);
  await pulseForm.getByTestId("pulse-submit").click();
  const contactRow = await waitForRow((e) => e.kind === "checkin" && e.note === sharedContactNote);
  expect(contactRow.crisis).toBe(false);
  expect(contactRow.wantsContact).toBe(true);
  expect(contactRow.author?.shareWithLeader).toBe(true);

  await pulseForm.getByTestId("pulse-share-name").setChecked(true);
  await pulseForm.getByTestId("pulse-display-name").fill("E2E Member Two");
  await pulseForm.getByTestId("pulse-share-pastor").setChecked(true);
  await pulseForm.getByTestId("pulse-wants-contact").setChecked(false);
  await pulseForm.getByTestId("pulse-note").fill(sharedCrisisNote);
  await pulseForm.getByTestId("pulse-submit").click();
  await expect(page.getByTestId("crisis-resources").first()).toBeVisible();
  const crisisRow = await waitForRow(
    (e) => e.kind === "checkin" && e.note === sharedCrisisNote && e.author?.shareWithLeader === true,
  );
  expect(crisisRow.crisis).toBe(true);
  expect(crisisRow.author?.shareWithPastor).toBe(true);

  await pulseForm.getByTestId("pulse-share-name").setChecked(false);
  await pulseForm.getByTestId("pulse-share-pastor").setChecked(false);
  await pulseForm.getByTestId("pulse-wants-contact").setChecked(true);
  await pulseForm.getByTestId("pulse-note").fill(unsharedCrisisNote);
  await pulseForm.getByTestId("pulse-submit").click();
  const redactedRow = await waitForRow(
    (e) => e.kind === "checkin" && e.note === unsharedCrisisNote && e.author?.shareWithLeader === false,
  );
  expect(redactedRow.crisis).toBe(true);

  // 2. Leader opens the owned group care page: only non-redacted rows render confirm controls.
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("group-card").first().waitFor();
  }
  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("shared-members")).toBeVisible();

  await expect(page.getByTestId(`outreach-confirm-${contactRow.id}`)).toHaveText("Confirm outreach");
  await expect(page.getByTestId(`outreach-confirm-${crisisRow.id}`)).toHaveText("Log outreach");
  await expect(page.getByTestId(`outreach-confirm-${redactedRow.id}`)).toHaveCount(0);
  await expect(page.getByTestId(`outreach-confirmed-${redactedRow.id}`)).toHaveCount(0);
  await expect(page.getByTestId(`member-checkin-row-${redactedRow.id}`)).toHaveCount(0);
  await expect(page.getByTestId("safety-alert")).toBeVisible();

  // 3. Confirm one row: exact id flips, sibling stays unconfirmed.
  await page.getByTestId(`outreach-confirm-${contactRow.id}`).click();
  await expect(page.getByTestId(`outreach-confirmed-${contactRow.id}`)).toBeVisible();
  await expect(page.getByTestId(`outreach-confirm-${contactRow.id}`)).toHaveCount(0);
  await expect(page.getByTestId(`outreach-confirm-${crisisRow.id}`)).toBeVisible();
  await expect(page.getByTestId(`outreach-confirmed-${crisisRow.id}`)).toHaveCount(0);
  const confirmedContact = await waitForRow((e) => e.id === contactRow.id);
  expect(typeof confirmedContact.outreachConfirmedAt).toBe("string");

  // 4. Reload proves persistence from the demo store, not local component state.
  await page.reload();
  await expect(page.getByTestId(`outreach-confirmed-${contactRow.id}`)).toBeVisible();
  await expect(page.getByTestId(`outreach-confirm-${contactRow.id}`)).toHaveCount(0);
  await expect(page.getByTestId(`outreach-confirm-${crisisRow.id}`)).toBeVisible();

  // Confirm the non-redacted crisis row and a seeded follow-up row.
  await page.getByTestId(`outreach-confirm-${crisisRow.id}`).click();
  await expect(page.getByTestId(`outreach-confirmed-${crisisRow.id}`)).toBeVisible();
  await expect(page.getByTestId("safety-alert")).toBeVisible();
  const confirmedCrisis = await waitForRow((e) => e.id === crisisRow.id);
  expect(typeof confirmedCrisis.outreachConfirmedAt).toBe("string");
  expect(confirmedCrisis.crisis).toBe(true);

  await page.getByTestId("outreach-confirm-ev-followup-1").click();
  await expect(page.getByTestId("outreach-confirmed-ev-followup-1")).toBeVisible();
  const confirmedFollowUp = await waitForRow((e) => e.id === "ev-followup-1");
  expect(typeof confirmedFollowUp.outreachConfirmedAt).toBe("string");

  // 5. Pastor still sees the crisis evidence and gets no leader confirm controls.
  await page.goto("/leader");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.getByTestId("demo-pastor").click();
  await page.waitForURL(/\/pastor\/care$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
  }
  await page.goto("/pastor/care/group-demo");
  await expect(page.getByTestId("pastor-group-care")).toBeVisible();
  await expect(page.getByTestId("pastor-timeline").getByText(sharedCrisisNote)).toBeVisible();
  await expect(page.locator('[data-testid^="outreach-confirm-"], [data-testid^="outreach-confirmed-"]')).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
