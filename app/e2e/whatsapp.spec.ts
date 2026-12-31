import { expect, test } from "@playwright/test";

test.describe("WhatsApp quick notes (default env-unset server)", () => {
  test("health, webhook 503s, unconfigured hub card without CSV upload, and intact CSV/planned connectors", async ({ page, context, request }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);

    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    expect(await health.json()).toMatchObject({ ok: true, storage: "demo" });

    const getHook = await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=challenge-123");
    expect(getHook.status()).toBe(503);
    expect(await getHook.json()).toEqual({ ok: false, reason: "not_configured" });

    const postHook = await request.post("/api/webhooks/whatsapp", {
      headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=" + "0".repeat(64) },
      data: JSON.stringify({ object: "whatsapp_business_account", entry: [] }),
    });
    expect(postHook.status()).toBe(503);
    expect(await postHook.json()).toEqual({ ok: false, reason: "not_configured" });
    expect((await request.get("/api/health")).status()).toBe(200);

    await page.goto("/");
    await page.getByTestId("demo-pastor").click();
    await page.waitForURL(/\/pastor\/care$/);
    if (await page.getByTestId("consent-accept").count()) {
      await page.getByTestId("consent-accept").click();
    }
    await page.goto("/pastor/hub");
    await expect(page.getByTestId("hub-page")).toBeVisible();

    const whatsappCard = page.getByTestId("connector-whatsapp");
    await expect(whatsappCard).toBeVisible();
    await expect(whatsappCard.getByTestId("whatsapp-hub-card")).toBeVisible();
    await expect(whatsappCard.getByTestId("whatsapp-hub-status")).toHaveText("Not configured in this environment");
    await expect(whatsappCard.locator("form, textarea, input[type='file']")).toHaveCount(0);
    await expect(page.getByTestId("hub-import-whatsapp")).toHaveCount(0);

    for (const id of ["care_notes", "events", "attendance", "follow_ups"]) {
      const panel = page.getByTestId(`connector-${id}`);
      await expect(panel).toBeVisible();
      if ((await page.getByTestId(`hub-import-${id}`).count()) === 0) {
        await panel.getByRole("button").first().click();
      }
      await expect(page.getByTestId(`hub-import-${id}`)).toBeVisible();
    }
    await expect(page.getByTestId("connector-teaching_resources")).toBeVisible();
    for (const id of [
      "care_notes",
      "events",
      "attendance",
      "follow_ups",
      "teaching_resources",
      "google_sheets",
      "whatsapp",
      "church_management",
    ]) {
      await expect(page.getByTestId(`connector-${id}`)).toBeVisible();
    }
  });

  test("leader care page shows WhatsApp link panel at 390px without horizontal overflow and issues a pending code without wa.me link when bot phone is unset", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/");
    await page.getByTestId("demo-leader").click();
    await page.waitForURL(/\/leader$/);
    if (await page.getByTestId("consent-accept").count()) {
      await page.getByTestId("consent-accept").click();
      await page.getByTestId("group-card").first().waitFor();
    }
    await page.goto("/leader/care/group-demo");

    const panel = page.getByTestId("whatsapp-link-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("whatsapp-link-status")).toContainText("not configured");
    const groupCode = panel.getByTestId("whatsapp-group-code");
    await expect(groupCode).toBeVisible();
    await expect(groupCode).toHaveText(/^[A-Z2-7]{6}$/);
    await expect(panel.getByTestId("whatsapp-link-start")).toBeVisible();
    await expect(panel.getByTestId("whatsapp-pending-code")).toHaveCount(0);
    await expect(panel.getByTestId("whatsapp-link-wa-href")).toHaveCount(0);

    const noOverflow = async () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(await noOverflow()).toBe(true);

    await panel.getByTestId("whatsapp-link-start").click();
    const pending = panel.getByTestId("whatsapp-pending-code");
    await expect(pending).toBeVisible();
    await expect(pending.locator("code")).toHaveText(/^[A-HJ-NP-Z2-9]{8}$/);
    await expect(pending.getByTestId("whatsapp-link-wa-href")).toHaveCount(0);
    expect(await noOverflow()).toBe(true);
  });
});
