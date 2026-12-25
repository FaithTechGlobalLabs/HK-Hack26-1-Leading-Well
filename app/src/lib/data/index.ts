import { RuntimeConfigError, runtimeMode } from "../runtime-mode";
import { DemoRepo } from "./demo";
import { SupabaseRepo } from "./supabase";
import type { AppUser, Group, Repo } from "./types";

export * from "./types";
export { SupabaseCareRepo } from "./supabase";

/**
 * Supabase when configured, the local demo store in demo mode, and a hard error when a
 * production runtime is missing both (so it can never silently fall back to ephemeral storage).
 */
export function getRepo(): Repo {
  const mode = runtimeMode();
  if (mode.kind === "supabase") return new SupabaseRepo();
  if (mode.kind === "demo") return new DemoRepo();
  throw new RuntimeConfigError();
}

export function canAccessGroup(user: AppUser, group: Group | null): group is Group {
  if (!group) return false;
  return group.leader_id === user.id || (user.role === "pastor" && group.church_id === user.church_id);
}
