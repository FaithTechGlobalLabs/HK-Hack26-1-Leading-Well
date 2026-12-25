import { afterEach, describe, expect, it, vi } from "vitest";
import type { Repo } from "@/lib/data";

const state = vi.hoisted(() => ({ cookieValue: undefined as string | undefined }));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "pilot_operator" && state.cookieValue !== undefined ? { value: state.cookieValue } : undefined,
  })),
}));

import { DEMO_OPERATOR_EMAIL, getOperatorSession } from "../operator";

const demoRepo = { kind: "demo" } as unknown as Repo;

afterEach(() => {
  vi.unstubAllEnvs();
  state.cookieValue = undefined;
});

describe("demo operator session", () => {
  it("accepts the fixed demo operator email when the allowlist is empty", async () => {
    vi.stubEnv("DEMO_MODE", "1");
    vi.stubEnv("PILOT_OPERATOR_EMAILS", "");
    state.cookieValue = DEMO_OPERATOR_EMAIL;
    expect(await getOperatorSession(demoRepo)).toEqual({ email: "operator@demo.local" });
  });

  it("rejects any other email-shaped cookie when the allowlist is empty", async () => {
    vi.stubEnv("DEMO_MODE", "1");
    vi.stubEnv("PILOT_OPERATOR_EMAILS", "");
    state.cookieValue = "someone@example.com";
    expect(await getOperatorSession(demoRepo)).toBeNull();
  });

  it("ignores the demo cookie outside demo mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("PILOT_OPERATOR_EMAILS", "");
    state.cookieValue = DEMO_OPERATOR_EMAIL;
    expect(await getOperatorSession(demoRepo)).toBeNull();
  });

  it("still honors a non-empty allowlist in demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "1");
    vi.stubEnv("PILOT_OPERATOR_EMAILS", "boss@example.com");
    state.cookieValue = "boss@example.com";
    expect(await getOperatorSession(demoRepo)).toEqual({ email: "boss@example.com" });
  });
});
