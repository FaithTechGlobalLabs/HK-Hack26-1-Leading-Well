"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, resetDemoDb } from "@/lib/data/demo";
import { DEMO_OPERATOR_EMAIL, OPERATOR_COOKIE } from "@/lib/pilot/operator";
import { RuntimeConfigError, runtimeMode } from "@/lib/runtime-mode";
import { createSupabaseServerClient, supabaseConfigured } from "@/lib/supabase/server";

export interface FormState {
  ok?: boolean;
  error?: string;
  message?: string;
}

async function origin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signInWithEmail(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "invalid_email" };
  if (!supabaseConfigured()) return { error: "not_configured" };
  const sb = await createSupabaseServerClient();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${await origin()}/auth/callback` } });
  if (error) return { error: "send_failed" };
  return { ok: true, message: "check_email" };
}

function requireDemoMode(): void {
  const mode = runtimeMode();
  if (mode.kind === "demo") return;
  if (mode.kind === "misconfigured") throw new RuntimeConfigError();
  throw new Error("Demo actions are disabled when Supabase is configured");
}

export async function demoOperatorSignIn() {
  requireDemoMode();
  (await cookies()).set(OPERATOR_COOKIE, DEMO_OPERATOR_EMAIL, { path: "/", sameSite: "lax", httpOnly: true });
  redirect("/ops/pilot");
}

export async function demoSignIn(role: "pastor" | "leader") {
  requireDemoMode();
  (await cookies()).set(DEMO_COOKIE, role === "pastor" ? "user-pastor" : "user-leader", { path: "/", sameSite: "lax", httpOnly: true });
  redirect(role === "pastor" ? "/pastor/care" : "/leader");
}

export async function demoPastorOnboardingSignIn() {
  requireDemoMode();
  (await cookies()).set(DEMO_COOKIE, "user-pastor", { path: "/", sameSite: "lax", httpOnly: true });
  redirect("/onboarding");
}

export async function resetDemo() {
  requireDemoMode();
  resetDemoDb();
  redirect("/");
}

export async function signOut() {
  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    await sb.auth.signOut();
  } else {
    (await cookies()).delete(DEMO_COOKIE);
    (await cookies()).delete(OPERATOR_COOKIE);
  }
  redirect("/");
}

export async function createChurch(_prev: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const locale = String(form.get("locale") ?? "en");
  if (!name) return { error: "required" };
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("create_church", { church_name: name, church_locale: locale });
  if (error) return { error: error.message.includes("profile exists") ? "alreadyInChurch" : "create_failed" };
  redirect("/pastor/care");
}

export async function joinChurch(_prev: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get("code") ?? "").trim();
  const locale = String(form.get("locale") ?? "en");
  if (!code) return { error: "required" };
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("join_church", { code, user_locale: locale });
  if (error) return { error: error.message.includes("another church") ? "alreadyInOtherChurch" : "join_failed" };
  redirect("/leader");
}
