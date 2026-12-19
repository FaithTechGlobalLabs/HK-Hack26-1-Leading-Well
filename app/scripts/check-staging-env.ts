export interface StagingEnvCheck {
  id: string;
  ok: boolean;
  message: string;
}

export function normalizeSupabaseUrl(value: string): string {
  try {
    const u = new URL(value.trim());
    return `${u.protocol}//${u.host.toLowerCase()}`;
  } catch {
    return value.trim().replace(/\/+$/, "").toLowerCase();
  }
}

export function supabaseProjectRef(value: string): string | null {
  try {
    const host = new URL(value.trim()).hostname.toLowerCase();
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function checkStagingEnv(env: NodeJS.ProcessEnv = process.env): StagingEnvCheck[] {
  const checks: StagingEnvCheck[] = [];
  for (const key of ["STAGING_SUPABASE_URL", "STAGING_SUPABASE_ANON_KEY", "STAGING_SUPABASE_SERVICE_ROLE_KEY"] as const) {
    const present = Boolean(env[key]?.trim());
    checks.push({ id: key, ok: present, message: present ? "set" : "missing" });
  }

  const stagingUrl = env.STAGING_SUPABASE_URL?.trim();
  const productionUrl = (env.PRODUCTION_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.trim();
  if (stagingUrl && productionUrl) {
    const sameUrl = normalizeSupabaseUrl(stagingUrl) === normalizeSupabaseUrl(productionUrl);
    const stagingRef = supabaseProjectRef(stagingUrl);
    const productionRef = supabaseProjectRef(productionUrl);
    const sameRef = Boolean(stagingRef && productionRef && stagingRef === productionRef);
    checks.push({
      id: "staging_url_differs_from_production",
      ok: !sameUrl && !sameRef,
      message: sameUrl || sameRef ? "STAGING_SUPABASE_URL points at the production project" : "staging project differs from production",
    });
  } else {
    checks.push({
      id: "staging_url_differs_from_production",
      ok: true,
      message: "no production URL in this shell to compare",
    });
  }

  const productionServiceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  checks.push({
    id: "no_production_service_key",
    ok: !productionServiceKey,
    message: productionServiceKey
      ? "SUPABASE_SERVICE_ROLE_KEY is set in this shell; unset it before running staging lanes"
      : "SUPABASE_SERVICE_ROLE_KEY is unset",
  });
  return checks;
}

export function stagingEnvOk(checks: StagingEnvCheck[]): boolean {
  return checks.every((c) => c.ok);
}

export function printStagingChecks(checks: StagingEnvCheck[]): void {
  for (const c of checks) console.log(`${c.ok ? "PASS" : "FAIL"} ${c.id}: ${c.message}`);
}

const isCli = Boolean(process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/check-staging-env.ts"));
if (isCli) {
  const checks = checkStagingEnv();
  printStagingChecks(checks);
  process.exit(stagingEnvOk(checks) ? 0 : 1);
}
