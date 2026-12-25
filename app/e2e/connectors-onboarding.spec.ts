import { expect, test } from "@playwright/test";

test("connector onboarding: preview, idempotent sample import and hub status", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

  // 1. Home page shows the demo onboarding link.
  await page.goto("/");
  await expect(page.getByTestId("demo-onboarding-link")).toBeVisible();

  // 2. Demo onboarding renders the shared connector cards without auth, then signs in as the demo pastor.
  await page.goto("/onboarding");
  await expect(page.getByTestId("demo-onboarding-page")).toBeVisible();
  for (const id of ["google", "typeform", "rock_rms"]) {
    await expect(page.getByTestId(`connector-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId("demo-onboarding-hint")).toBeVisible();
  await expect(page.getByTestId("connector-status-google")).toContainText("Not connected");
  await page.getByTestId("demo-onboarding-pastor").click();
  await expect(page.getByTestId("demo-onboarding-hint")).toHaveCount(0);
  await expect(page.getByTestId("connector-google")).toBeVisible();

  // 3. Preview Google sample: counts, new counts and a mapped sample record.
  await page.getByTestId("connector-preview-google").click();
  const googlePreview = page.getByTestId("connector-preview-result-google");
  await expect(googlePreview).toBeVisible();
  await expect(googlePreview).toContainText("13 people");
  await expect(googlePreview).toContainText("2 groups");
  await expect(googlePreview).toContainText("13 memberships");
  await expect(googlePreview).toContainText("4 sign-ups");
  await expect(googlePreview).toContainText("New: 13 people, 2 groups, 13 memberships, 4 sign-ups");
  await expect(googlePreview).toContainText("Already imported: 0 people, 0 groups, 0 memberships, 0 sign-ups");
  await expect(googlePreview).toContainText("Priya Nair");
  await expect(googlePreview).toContainText("Friday Youth Night");

  // 4. Import Google sample, then re-import to see duplicates skipped.
  await page.getByTestId("connector-import-google").click();
  const googleResult = page.getByTestId("connector-result-google");
  await expect(googleResult).toContainText(
    "Imported 13 people, 2 groups, 13 memberships, 4 sign-ups. Skipped duplicates: 0 people, 0 groups, 0 memberships, 0 sign-ups.",
  );
  await expect(page.getByTestId("connector-status-google")).toContainText("Connected");
  await expect(page.getByTestId("connector-status-google")).toContainText("Last import:");

  await page.getByTestId("connector-import-google").click();
  await expect(googleResult).toContainText(
    "Imported 0 people, 0 groups, 0 memberships, 0 sign-ups. Skipped duplicates: 13 people, 2 groups, 13 memberships, 4 sign-ups.",
  );

  // 5. Preview Typeform shows its new counts after Google is stored.
  await page.getByTestId("connector-preview-typeform").click();
  const typeformPreview = page.getByTestId("connector-preview-result-typeform");
  await expect(typeformPreview).toBeVisible();
  await expect(typeformPreview).toContainText("3 sign-ups");
  await expect(typeformPreview).toContainText("New: 0 people, 0 groups, 0 memberships, 3 sign-ups");
  await expect(typeformPreview).toContainText("Amelia Chow");

  // 6. Pastor hub shows the saved import status and sample cards.
  await page.goto("/pastor/hub");
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
  }
  await expect(page.getByTestId("hub-page")).toBeVisible();
  for (const id of ["google", "typeform", "rock_rms"]) {
    await expect(page.getByTestId(`connector-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId("connector-status-google")).toContainText("Connected");
  await expect(page.getByTestId("connector-status-google")).toContainText("Last import:");
  await expect(page.getByTestId("connector-status-typeform")).toContainText("Not connected");
});
