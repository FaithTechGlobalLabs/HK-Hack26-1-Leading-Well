export type RuntimeMode =
  | { kind: "supabase" }
  | { kind: "demo" }
  | { kind: "misconfigured"; missing: "supabase" };

export const RUNTIME_CONFIG_MESSAGE =
  "Storage is not configured for production. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, or set DEMO_MODE=1 to run the local demo.";

/** Next forwards an existing error digest to the client error boundary in production. */
export const RUNTIME_CONFIG_DIGEST = "RUNTIME_CONFIG_ERROR";

export function runtimeMode(env: Record<string, string | undefined> = process.env): RuntimeMode {
  if (env.NEXT_PUBLIC_SUPABASE_URL?.trim() && env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) return { kind: "supabase" };
  if (env.DEMO_MODE === "1") return { kind: "demo" };
  if (env.DEMO_MODE === "0") return { kind: "misconfigured", missing: "supabase" };
  if (env.NODE_ENV === "production") return { kind: "misconfigured", missing: "supabase" };
  return { kind: "demo" };
}

export function demoModeEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return runtimeMode(env).kind === "demo";
}

export class RuntimeConfigError extends Error {
  readonly digest = RUNTIME_CONFIG_DIGEST;

  constructor(message: string = RUNTIME_CONFIG_MESSAGE) {
    super(message);
    this.name = "RuntimeConfigError";
  }
}
