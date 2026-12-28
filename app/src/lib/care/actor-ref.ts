import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

export const MEMBER_REF_COOKIE = "lw_care_ref";
export const MEMBER_REF_PATTERN = /^[a-f0-9]{32}$/;
export const MEMBER_REF_MAX_AGE = 60 * 60 * 24 * 400;

export function createMemberRefValue(): string {
  return randomBytes(16).toString("hex");
}

export function normalizeMemberRef(value: string | null | undefined): string | null {
  return typeof value === "string" && MEMBER_REF_PATTERN.test(value) ? value : null;
}

export function actorRefForMember(value: string): string {
  return `m:${value}`;
}

export function actorRefForLeader(userId: string): string {
  return `u:${userId}`;
}

export function memberRefCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/care",
    maxAge: MEMBER_REF_MAX_AGE,
  };
}

/** Read-only lookup for server components; returns null when no valid reference cookie exists. */
export async function readMemberActorRef(): Promise<string | null> {
  try {
    const store = await cookies();
    const value = normalizeMemberRef(store.get(MEMBER_REF_COOKIE)?.value);
    return value ? actorRefForMember(value) : null;
  } catch {
    return null;
  }
}

/** Read or create the anonymous browser reference. Only call from server actions (sets a cookie). */
export async function ensureMemberActorRef(): Promise<string> {
  const store = await cookies();
  const existing = normalizeMemberRef(store.get(MEMBER_REF_COOKIE)?.value);
  if (existing) return actorRefForMember(existing);
  const created = createMemberRefValue();
  store.set(MEMBER_REF_COOKIE, created, memberRefCookieOptions());
  return actorRefForMember(created);
}
