import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { getRepo } from "@/lib/data";
import { RuntimeConfigError, demoModeEnabled, runtimeMode } from "@/lib/runtime-mode";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runtimeMode", () => {
  it("uses Supabase when both keys are set, even in production with DEMO_MODE=1", () => {
    expect(
      runtimeMode({
        NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
        DEMO_MODE: "1",
        NODE_ENV: "production",
      }),
    ).toEqual({ kind: "supabase" });
  });

  it("treats a production runtime without Supabase env as misconfigured", () => {
    expect(runtimeMode({ NODE_ENV: "production" })).toEqual({ kind: "misconfigured", missing: "supabase" });
  });

  it("keeps a dev or test runtime without Supabase env in demo mode", () => {
    expect(runtimeMode({ NODE_ENV: "development" })).toEqual({ kind: "demo" });
    expect(runtimeMode({ NODE_ENV: "test" })).toEqual({ kind: "demo" });
  });

  it("honors DEMO_MODE=1 in production", () => {
    expect(runtimeMode({ DEMO_MODE: "1", NODE_ENV: "production" })).toEqual({ kind: "demo" });
  });

  it("treats DEMO_MODE=0 in development as misconfigured", () => {
    expect(runtimeMode({ DEMO_MODE: "0", NODE_ENV: "development" })).toEqual({ kind: "misconfigured", missing: "supabase" });
  });

  it("treats partial or blank Supabase env in production as misconfigured", () => {
    expect(runtimeMode({ NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co", NODE_ENV: "production" })).toEqual({
      kind: "misconfigured",
      missing: "supabase",
    });
    expect(runtimeMode({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key", NODE_ENV: "production" })).toEqual({
      kind: "misconfigured",
      missing: "supabase",
    });
    expect(
      runtimeMode({ NEXT_PUBLIC_SUPABASE_URL: "   ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key", NODE_ENV: "production" }),
    ).toEqual({ kind: "misconfigured", missing: "supabase" });
  });

  it("reports demo mode only when the resolved mode is demo", () => {
    expect(demoModeEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(demoModeEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(
      demoModeEnabled({ NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", DEMO_MODE: "1" }),
    ).toBe(false);
  });
});

describe("getRepo runtime guard", () => {
  it("returns the demo repository only in demo mode", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("DEMO_MODE", "1");
    expect(getRepo().kind).toBe("demo");
  });

  it("returns the Supabase repository when Supabase is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    expect(getRepo().kind).toBe("supabase");
  });

  it("refuses to fall back to demo storage when production is misconfigured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => getRepo()).toThrow(RuntimeConfigError);
    try {
      getRepo();
    } catch (error) {
      expect(error).toMatchObject({ name: "RuntimeConfigError", digest: "RUNTIME_CONFIG_ERROR" });
    }
  });

  it("names the configuration fix in the misconfiguration error", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("NODE_ENV", "production");
    let message = "";
    try {
      getRepo();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(message).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(message).toContain("DEMO_MODE=1");
  });
});

describe("health route", () => {
  it("reports the demo store when running the local demo", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("DEMO_MODE", "1");
    vi.stubEnv("MOCK_AI", "1");
    const res = await health();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, storage: "demo", ai: "mock" });
  });

  it("returns 503 when production has no storage configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("NODE_ENV", "production");
    const res = await health();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, storage: "unconfigured", ai: "mock" });
  });
});
