import { expect, test } from "@playwright/test";

const hosted = Boolean(process.env.E2E_HOSTED && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.E2E_CARE_TOKEN);

test.describe("hosted care hub", () => {
  test.skip(!hosted, "Set E2E_HOSTED, Supabase env and E2E_CARE_TOKEN to run hosted lanes");

  test("hosted member care link loads the group board and prayer form", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.goto(`/care/${process.env.E2E_CARE_TOKEN}`);
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByTestId("member-prayer-form")).toBeVisible();
    await expect(page.getByTestId("unavailable")).toHaveCount(0);
  });
});
