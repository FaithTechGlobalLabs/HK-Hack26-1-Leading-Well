const REQUIRED = [
  "STAGING_SUPABASE_URL",
  "STAGING_SUPABASE_ANON_KEY",
  "STAGING_SUPABASE_SERVICE_ROLE_KEY",
] as const;

let failed = false;

function report(name: string, ok: boolean, message: string) {
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${message}`);
}

const stagingUrl = process.env.STAGING_SUPABASE_URL?.trim();
const productionUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const productionServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

for (const key of REQUIRED) {
  const present = Boolean(process.env[key]?.trim());
  report(key, present, present ? "set" : "missing");
}

if (stagingUrl && productionUrl) {
  report(
    "staging_url_differs_from_production",
    stagingUrl !== productionUrl,
    stagingUrl !== productionUrl
      ? "STAGING_SUPABASE_URL differs from NEXT_PUBLIC_SUPABASE_URL"
      : "STAGING_SUPABASE_URL equals NEXT_PUBLIC_SUPABASE_URL",
  );
} else {
  report("staging_url_differs_from_production", true, "no production URL in this shell to compare");
}

report(
  "no_production_service_key",
  !productionServiceKey,
  productionServiceKey
    ? "SUPABASE_SERVICE_ROLE_KEY is set in this shell; unset it before running staging lanes"
    : "SUPABASE_SERVICE_ROLE_KEY is unset",
);

process.exit(failed ? 1 : 0);
