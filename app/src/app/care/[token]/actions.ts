"use server";

import { revalidatePath } from "next/cache";
import { incrementMemberPrayerSupport, submitMemberCheckin, submitMemberPrayer } from "@/lib/care/service";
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

export async function incrementPrayerSupportAction(token: string, prayerId: string) {
  try {
    const result = await incrementMemberPrayerSupport(token, prayerId);
    if (result.ok) revalidatePath(`/care/${token}`);
    return result;
  } catch {
    return { ok: false };
  }
}
