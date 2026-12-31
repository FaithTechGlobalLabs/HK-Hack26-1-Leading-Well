import { describe, expect, it } from "vitest";
import { REQUIRED_ENV, REQUIRED_MIGRATIONS, preflightOk, runPreflight, type PreflightSnapshot } from "../preflight";

const baseEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-placeholder",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
};

function snapshot(over: Partial<PreflightSnapshot> = {}): PreflightSnapshot {
  return {
    env: baseEnv,
    appliedMigrations: REQUIRED_MIGRATIONS.map((m) => m.version),
    catalogResourceCount: 12,
    pilotChurches: [1, 2, 3].map((n) => ({
      id: `church-${n}`,
      name: `Church ${n}`,
      active: true,
      careLinks: [{ token: `care-${n}`, groupId: `group-${n}`, active: true }],
      leaderIds: [`leader-${n}`],
      leaderSurveys: [{ leaderId: `leader-${n}`, phase: "before" }],
    })),
    ...over,
  };
}

describe("pilot preflight", () => {
  it("passes on a complete snapshot", () => {
    const checks = runPreflight(snapshot());
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(preflightOk(checks)).toBe(true);
  });

  it("fails with a named reason for a missing env var and never prints the secret", () => {
    const env = { ...baseEnv, NEXT_PUBLIC_SUPABASE_ANON_KEY: "" };
    const checks = runPreflight(snapshot({ env }));
    expect(checks.find((c) => c.id === "env:NEXT_PUBLIC_SUPABASE_ANON_KEY")).toMatchObject({ ok: false });
    expect(checks.map((c) => c.message).join(" ")).not.toContain("service-role-secret-value");
    for (const key of REQUIRED_ENV) expect(typeof checks.find((c) => c.id === `env:${key}`)?.ok).toBe("boolean");
  });

  it("passes without the unapplied 20261228000000 prayer board migration", () => {
    const versions = REQUIRED_MIGRATIONS.map((m) => m.version);
    expect(versions.map(String)).not.toContain("20261228000000");
    const applied = versions.filter((v) => String(v) !== "20261228000000");
    const checks = runPreflight(snapshot({ appliedMigrations: applied }));
    expect(checks.filter((c) => c.id.startsWith("migration:") && !c.ok)).toEqual([]);
    expect(preflightOk(checks)).toBe(true);
  });

  it("fails for a missing migration with its timestamp", () => {
    const applied = REQUIRED_MIGRATIONS.map((m) => m.version).filter((v) => v !== "20261218050000");
    const checks = runPreflight(snapshot({ appliedMigrations: applied }));
    expect(checks.find((c) => c.id === "migration:20261218050000")).toMatchObject({
      ok: false,
      message: expect.stringContaining("20261218050000_pilot_leader_surveys.sql"),
    });
  });

  it("tracks the whatsapp leader bindings migration and fails when it is not applied", () => {
    expect(REQUIRED_MIGRATIONS.map((m) => m.file)).toContain("20261231000000_whatsapp_leader_bindings.sql");
    const applied = REQUIRED_MIGRATIONS.map((m) => m.version).filter((v) => v !== "20261231000000");
    const checks = runPreflight(snapshot({ appliedMigrations: applied }));
    expect(checks.find((c) => c.id === "migration:20261231000000")).toMatchObject({
      ok: false,
      message: expect.stringContaining("20261231000000_whatsapp_leader_bindings.sql"),
    });
  });

  it("fails when the catalog has zero rows", () => {
    const checks = runPreflight(snapshot({ catalogResourceCount: 0 }));
    expect(checks.find((c) => c.id === "catalog")?.ok).toBe(false);
  });

  it("fails a church without an active care link", () => {
    const s = snapshot();
    s.pilotChurches[1].careLinks = [];
    const checks = runPreflight(s);
    expect(checks.find((c) => c.id === "care_link:church-2")).toMatchObject({
      ok: false,
      message: expect.stringContaining("Church 2"),
    });
  });

  it("fails a leader without a before survey and names the leader", () => {
    const s = snapshot();
    s.pilotChurches[0].leaderSurveys = [];
    const checks = runPreflight(s);
    expect(checks.find((c) => c.id === "leader_before_survey:leader-1")).toMatchObject({
      ok: false,
      message: expect.stringContaining("leader-1"),
    });
  });

  it("warns and passes in demo mode when Supabase env is absent", () => {
    const checks = runPreflight(snapshot({ env: {} }));
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({ id: "demo_mode", ok: true, warning: true });
    expect(preflightOk(checks)).toBe(true);
  });
});
