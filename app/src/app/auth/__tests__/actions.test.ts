import { afterEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  set: vi.fn(),
  delete: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ set: mock.set, delete: mock.delete })),
  headers: vi.fn(async () => new Headers()),
}));
vi.mock("next/navigation", () => ({ redirect: mock.redirect }));

import { demoOperatorSignIn, demoSignIn, resetDemo } from "../actions";
import { RuntimeConfigError } from "@/lib/runtime-mode";

function stubDemoMode() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
  vi.stubEnv("DEMO_MODE", "1");
}

function stubSupabaseMode() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  vi.stubEnv("DEMO_MODE", "");
}

function stubMisconfiguredProduction() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
  vi.stubEnv("DEMO_MODE", "");
  vi.stubEnv("NODE_ENV", "production");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("demo auth guards", () => {
  it("sets the demo leader cookie and redirects in demo mode", async () => {
    stubDemoMode();
    await expect(demoSignIn("leader")).rejects.toThrow("REDIRECT:/leader");
    expect(mock.set).toHaveBeenCalledWith("demo_user", "user-leader", { path: "/", sameSite: "lax", httpOnly: true });
  });

  it("sets the fixed demo operator identity and redirects in demo mode", async () => {
    stubDemoMode();
    await expect(demoOperatorSignIn()).rejects.toThrow("REDIRECT:/ops/pilot");
    expect(mock.set).toHaveBeenCalledWith("pilot_operator", "operator@demo.local", { path: "/", sameSite: "lax", httpOnly: true });
  });

  it("blocks all demo actions when Supabase is configured", async () => {
    stubSupabaseMode();
    await expect(demoSignIn("leader")).rejects.toThrow("Demo actions are disabled when Supabase is configured");
    await expect(demoOperatorSignIn()).rejects.toThrow("Demo actions are disabled when Supabase is configured");
    await expect(resetDemo()).rejects.toThrow("Demo actions are disabled when Supabase is configured");
    expect(mock.set).not.toHaveBeenCalled();
    expect(mock.redirect).not.toHaveBeenCalled();
  });

  it("blocks all demo actions when production has no storage configured", async () => {
    stubMisconfiguredProduction();
    await expect(demoSignIn("leader")).rejects.toThrow(RuntimeConfigError);
    await expect(demoOperatorSignIn()).rejects.toThrow(RuntimeConfigError);
    await expect(resetDemo()).rejects.toThrow(RuntimeConfigError);
    expect(mock.set).not.toHaveBeenCalled();
    expect(mock.redirect).not.toHaveBeenCalled();
  });
});
