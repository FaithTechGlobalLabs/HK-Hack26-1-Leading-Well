import { execFileSync } from "node:child_process";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type BrowserContext } from "@playwright/test";

const stagingUrl = process.env.STAGING_SUPABASE_URL?.trim();
const stagingAnon = process.env.STAGING_SUPABASE_ANON_KEY?.trim();
const stagingService = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY?.trim();
const stagingConfigured = Boolean(stagingUrl && stagingAnon && stagingService);
const hosted = Boolean(process.env.E2E_HOSTED && stagingConfigured && process.env.E2E_CARE_TOKEN);
const staffPassword = process.env.E2E_STAFF_PASSWORD;
const leaderEmail = process.env.E2E_LEADER_EMAIL;
const pastorEmail = process.env.E2E_PASTOR_EMAIL;
const groupId = process.env.E2E_GROUP_ID;

const REQUIRED_MIGRATIONS = [
  "20261114000000",
  "20261114010000",
  "20261218010000",
  "20261218010100",
  "20261218030000",
  "20261218040000",
  "20261218041000",
  "20261218050000",
  "20261220000000",
];

function adminClient() {
  return createClient(stagingUrl!, stagingService!, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signInStaff(context: BrowserContext, email: string) {
  const jar = new Map<string, string>();
  const sb = createServerClient(stagingUrl!, stagingAnon!, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => {
        for (const { name, value } of list) jar.set(name, value);
      },
    },
  });
  const { error } = await sb.auth.signInWithPassword({ email, password: staffPassword! });
  if (error) throw error;
  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3100";
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, url: baseURL })));
}

test.describe("hosted care hub", () => {
  test.skip(!hosted, "Set STAGING_SUPABASE_*, E2E_HOSTED and E2E_CARE_TOKEN to run hosted lanes");

  test("hosted member care link loads the group board and prayer form", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.goto(`/care/${process.env.E2E_CARE_TOKEN}`);
    await expect(page.getByTestId("member-care-page")).toBeVisible();
    await expect(page.getByTestId("member-prayer-form")).toBeVisible();
    await expect(page.getByTestId("care-unavailable")).toHaveCount(0);
  });

  test("hosted member posts a prayer with the consent version stored", async ({ page, context }) => {
    await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
    await page.goto(`/care/${process.env.E2E_CARE_TOKEN}`);
    const form = page.getByTestId("member-prayer-form");
    await expect(form).toBeVisible();
    const body = `Hosted e2e prayer ${Date.now()}`;
    await form.getByTestId("prayer-text").fill(body);
    await form.getByTestId("prayer-consent").check();
    await form.getByTestId("prayer-submit").click();
    await expect(form.getByTestId("prayer-result")).toBeVisible();

    const { data, error } = await adminClient()
      .from("care_evidence")
      .select("consent_version, payload")
      .eq("kind", "prayer")
      .order("created_at", { ascending: false })
      .limit(20);
    expect(error).toBeNull();
    expect(
      (data ?? []).some(
        (row) =>
          (row as { payload?: { body?: string }; consent_version?: string }).payload?.body === body &&
          Boolean((row as { consent_version?: string }).consent_version),
      ),
    ).toBe(true);
  });

  test("migration ledger includes all nine migrations", async () => {
    const { data, error } = await adminClient().schema("supabase_migrations").from("schema_migrations").select("version");
    expect(error).toBeNull();
    const versions = new Set((data ?? []).map((row) => String((row as { version?: string }).version)));
    for (const migration of REQUIRED_MIGRATIONS) expect(versions.has(migration)).toBe(true);
  });

  test("anon client cannot read care evidence", async () => {
    const anon = createClient(stagingUrl!, stagingAnon!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await anon.from("care_evidence").select("id").limit(1);
    expect(error ? true : (data ?? []).length === 0).toBe(true);
  });

  test("signed-out staff and operator routes are denied", async ({ page, request }) => {
    const ops = await page.goto("/ops/pilot");
    expect(ops?.status() ?? 404).toBe(404);
    await expect(page.getByTestId("ops-pilot-page")).toHaveCount(0);
    expect((await request.get("/api/ops/pilot/export")).status()).toBe(404);
    expect((await request.get("/api/pastor/scorecard/export")).status()).toBe(403);
    await page.goto("/leader");
    await expect(page).not.toHaveURL(/\/leader$/);
  });

  test("leader consent gate and church-scoped group care", async ({ page, context }) => {
    test.skip(!leaderEmail || !staffPassword || !groupId, "Set E2E_LEADER_EMAIL, E2E_STAFF_PASSWORD and E2E_GROUP_ID");
    await signInStaff(context, leaderEmail!);
    await page.goto("/leader");
    if (await page.getByTestId("consent-gate").count()) {
      await page.getByTestId("consent-accept").click();
    }
    await expect(page.getByTestId("group-card").first()).toBeVisible();
    await page.goto(`/leader/care/${groupId}`);
    await expect(page.getByTestId("care-brief")).toBeVisible();
  });

  test("pastor scorecard and CSV export render own-church data", async ({ page, context }) => {
    test.skip(!pastorEmail || !staffPassword, "Set E2E_PASTOR_EMAIL and E2E_STAFF_PASSWORD");
    await signInStaff(context, pastorEmail!);
    await page.goto("/pastor/care");
    if (await page.getByTestId("consent-gate").count()) {
      await page.getByTestId("consent-accept").click();
    }
    await page.goto("/pastor/scorecard");
    await expect(page.getByTestId("pastor-scorecard-page")).toBeVisible();
    await expect(page.getByTestId("scorecard-flags")).toBeVisible();
    const res = await context.request.get("/api/pastor/scorecard/export");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
  });

  test("verify:rls passes every cross-church assertion", async () => {
    test.setTimeout(120_000);
    const out = execFileSync("npm", ["run", "verify:rls"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        STAGING_SUPABASE_URL: stagingUrl,
        STAGING_SUPABASE_ANON_KEY: stagingAnon,
        STAGING_SUPABASE_SERVICE_ROLE_KEY: stagingService,
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
      },
      encoding: "utf8",
    });
    expect(out).toContain("PASS");
    expect(out).not.toContain("FAIL");
  });
});
