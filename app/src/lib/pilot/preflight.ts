export const REQUIRED_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export const REQUIRED_MIGRATIONS = [
  { version: "20261114000000", file: "20261114000000_init.sql" },
  { version: "20261114010000", file: "20261114010000_lock_submit_rpc.sql" },
  { version: "20261218010000", file: "20261218010000_care_hub.sql" },
  { version: "20261218010100", file: "20261218010100_care_hub_rls.sql" },
  { version: "20261218030000", file: "20261218030000_harden_rls.sql" },
  { version: "20261218040000", file: "20261218040000_pilot_consent.sql" },
  { version: "20261218041000", file: "20261218041000_pilot_provisioning.sql" },
  { version: "20261218050000", file: "20261218050000_pilot_leader_surveys.sql" },
  { version: "20261220000000", file: "20261220000000_care_hub_contacted_status.sql" },
  { version: "20261231000000", file: "20261231000000_whatsapp_leader_bindings.sql" },
] as const;

export interface PreflightChurch {
  id: string;
  name: string;
  active: boolean;
  careLinks: { token: string; groupId: string; active: boolean }[];
  leaderIds: string[];
  leaderSurveys: { leaderId: string; phase: string }[];
}

export interface PreflightSnapshot {
  env: Record<string, string | undefined>;
  appliedMigrations: string[];
  catalogResourceCount: number;
  pilotChurches: PreflightChurch[];
}

export interface PreflightCheck {
  id: string;
  ok: boolean;
  warning?: boolean;
  message: string;
}

export function isDemoMode(env: Record<string, string | undefined>): boolean {
  return REQUIRED_ENV.every((key) => !env[key]?.trim());
}

export function runPreflight(snapshot: PreflightSnapshot): PreflightCheck[] {
  const { env } = snapshot;
  if (isDemoMode(env)) {
    return [{ id: "demo_mode", ok: true, warning: true, message: "Demo mode: Supabase env is absent; hosted pilot checks skipped." }];
  }
  const checks: PreflightCheck[] = [];
  for (const key of REQUIRED_ENV) {
    const present = !!env[key]?.trim();
    checks.push({
      id: `env:${key}`,
      ok: present,
      message: present ? `${key} is set` : `missing required env ${key}`,
    });
  }
  for (const m of REQUIRED_MIGRATIONS) {
    const applied = snapshot.appliedMigrations.some((v) => v === m.version || v === m.file || v.startsWith(`${m.version}_`));
    checks.push({
      id: `migration:${m.version}`,
      ok: applied,
      message: applied ? `migration ${m.file} applied` : `missing migration ${m.file}`,
    });
  }
  checks.push({
    id: "catalog",
    ok: snapshot.catalogResourceCount > 0,
    message: snapshot.catalogResourceCount > 0 ? `catalog has ${snapshot.catalogResourceCount} resource(s)` : "catalog resource count is zero; run npm run seed:catalog",
  });
  const active = snapshot.pilotChurches.filter((c) => c.active);
  const countOk = active.length === 3;
  checks.push({
    id: "pilot_churches",
    ok: countOk,
    message: countOk ? "3 active pilot churches found" : `expected 3 active pilot churches, found ${active.length}`,
  });
  for (const c of active) {
    const activeLinks = c.careLinks.filter((l) => l.active);
    checks.push({
      id: `care_link:${c.id}`,
      ok: activeLinks.length > 0,
      message: activeLinks.length > 0 ? `church "${c.name}" has ${activeLinks.length} active care link(s)` : `church "${c.name}" has no active care link`,
    });
    if (!c.leaderIds.length) {
      checks.push({ id: `leaders:${c.id}`, ok: false, message: `church "${c.name}" has no leaders` });
    }
    for (const leaderId of c.leaderIds) {
      const hasBefore = c.leaderSurveys.some((s) => s.leaderId === leaderId && s.phase === "before");
      checks.push({
        id: `leader_before_survey:${leaderId}`,
        ok: hasBefore,
        message: hasBefore ? `leader ${leaderId} in "${c.name}" has a before survey` : `leader ${leaderId} in "${c.name}" has no before survey`,
      });
    }
  }
  return checks;
}

export function preflightOk(checks: PreflightCheck[]): boolean {
  return checks.every((c) => c.ok);
}
