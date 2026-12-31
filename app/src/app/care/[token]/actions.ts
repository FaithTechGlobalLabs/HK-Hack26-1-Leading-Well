"use server";

import { revalidatePath } from "next/cache";
import {
  recordMemberPrayerViews,
  submitMemberCheckin,
  submitMemberPrayer,
  toggleMemberPrayerReaction,
} from "@/lib/care/service";
import { ensureMemberActorRef } from "@/lib/care/actor-ref";
import { keywordCrisis } from "@/lib/engine/pii";

function fallbackCrisis(raw: unknown, key: string): boolean {
  if (!raw || typeof raw !== "object") return false;
  const v = (raw as Record<string, unknown>)[key];
  return typeof v === "string" ? keywordCrisis(v) : false;
}

export async function submitMemberCheckinAction(token: string, input: unknown) {
  try {
    const result = await submitMemberCheckin(token, input);
    if (result.ok) revalidatePath(`/care/${token}`);
    return result;
  } catch {
    return { ok: false, crisis: fallbackCrisis(input, "note"), error: "invalid" };
  }
}

export async function submitMemberPrayerAction(token: string, input: unknown) {
  try {
    const result = await submitMemberPrayer(token, input);
    if (result.ok) revalidatePath(`/care/${token}`);
    return result;
  } catch {
    return { ok: false, crisis: fallbackCrisis(input, "text"), error: "invalid" };
  }
}

export async function togglePrayerReactionAction(token: string, prayerId: string) {
  try {
    const actorRef = await ensureMemberActorRef();
    const result = await toggleMemberPrayerReaction(token, prayerId, actorRef);
    if (result.ok) revalidatePath(`/care/${token}`);
    return result;
  } catch {
    return { ok: false };
  }
}

export async function recordPrayerViewsAction(token: string, prayerIds: unknown) {
  try {
    if (!Array.isArray(prayerIds)) return { ok: false, recorded: 0 };
    const ids = prayerIds.filter((id): id is string => typeof id === "string").slice(0, 200);
    if (!ids.length) return { ok: true, recorded: 0 };
    const actorRef = await ensureMemberActorRef();
    return await recordMemberPrayerViews(token, ids, actorRef);
  } catch {
    return { ok: false, recorded: 0 };
  }
}
