/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "@supabase/supabase-js";
import {
  REQUIRED_ENV,
  isDemoMode,
  preflightOk,
  runPreflight,
  type PreflightChurch,
  type PreflightSnapshot,
} from "../src/lib/pilot/preflight";

function print(checks: ReturnType<typeof runPreflight>) {
  for (const c of checks) {
    console.log(`${c.ok ? "PASS" : "FAIL"}${c.warning ? " (warning)" : ""} ${c.id}: ${c.message}`);
  }
}

async function main() {
  const staging = Boolean(
    process.env.STAGING_SUPABASE_URL?.trim() ||
      process.env.STAGING_SUPABASE_ANON_KEY?.trim() ||
      process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
  const env = staging
    ? {
        NEXT_PUBLIC_SUPABASE_URL: process.env.STAGING_SUPABASE_URL?.trim(),
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.STAGING_SUPABASE_ANON_KEY?.trim(),
        SUPABASE_SERVICE_ROLE_KEY: process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY?.trim(),
      }
    : {
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      };
  if (isDemoMode(env)) {
    const checks = runPreflight({ env, appliedMigrations: [], catalogResourceCount: 0, pilotChurches: [] });
    print(checks);
    process.exit(0);
  }
  const missing = REQUIRED_ENV.filter((k) => !env[k]?.trim());
  if (missing.length) {
    const checks = runPreflight({ env, appliedMigrations: [], catalogResourceCount: 0, pilotChurches: [] });
    print(checks);
    process.exit(1);
  }

  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [ledger, resources, churches, groups, links, profiles, surveys] = await Promise.all([
    admin.schema("supabase_migrations").from("schema_migrations").select("version, name"),
    admin.from("resources").select("id", { count: "exact", head: true }).is("church_id", null),
    admin.from("churches").select("id, name, pilot_active").eq("pilot_active", true),
    admin.from("groups").select("id, church_id, leader_id"),
    admin.from("care_links").select("token, group_id, active, church_id"),
    admin.from("profiles").select("user_id, role, church_id").eq("role", "leader"),
    admin.from("pilot_leader_surveys").select("leader_id, phase, church_id"),
  ]);
  const err = ledger.error ?? resources.error ?? churches.error ?? groups.error ?? links.error ?? profiles.error ?? surveys.error;
  if (err) {
    console.error("FAIL preflight_query:", err.message);
    process.exit(1);
  }
  const appliedMigrations = ((ledger.data ?? []) as any[]).map((r) => `${r.version ?? ""}${r.name ? `_${r.name}` : ""}`);
  const pilotChurches: PreflightChurch[] = ((churches.data ?? []) as any[]).map((c) => {
    const churchGroups = ((groups.data ?? []) as any[]).filter((g) => g.church_id === c.id);
    const groupIds = new Set(churchGroups.map((g) => g.id));
    const leaderIds = ((profiles.data ?? []) as any[]).filter((p) => p.church_id === c.id && p.role === "leader").map((p) => p.user_id);
    return {
      id: c.id,
      name: c.name,
      active: Boolean(c.pilot_active),
      careLinks: ((links.data ?? []) as any[])
        .filter((l) => l.church_id === c.id || groupIds.has(l.group_id))
        .map((l) => ({ token: l.token, groupId: l.group_id, active: Boolean(l.active) })),
      leaderIds,
      leaderSurveys: ((surveys.data ?? []) as any[])
        .filter((s) => s.church_id === c.id)
        .map((s) => ({ leaderId: s.leader_id, phase: s.phase })),
    };
  });
  const snapshot: PreflightSnapshot = {
    env,
    appliedMigrations,
    catalogResourceCount: resources.count ?? 0,
    pilotChurches,
  };
  const checks = runPreflight(snapshot);
  print(checks);
  process.exit(preflightOk(checks) ? 0 : 1);
}

main().catch((e) => {
  console.error("FAIL preflight:", e instanceof Error ? e.message : e);
  process.exit(1);
});
