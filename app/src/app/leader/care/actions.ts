"use server";

import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import {
  createCareNote,
  createFollowUp,
  prayForRequest,
  requestSupport,
  resolveSupportRequest,
  setFollowUpStatus,
  setPrayerStatus,
  submitLeaderCheckin,
  submitLeaderPrayer,
} from "@/lib/care/service";
import { keywordCrisis } from "@/lib/engine/pii";
import { requireUser } from "@/lib/services";

function revalidateGroup(groupId: string) {
  revalidatePath(`/leader/care/${groupId}`);
  revalidatePath("/leader");
  revalidatePath("/pastor/care");
  revalidatePath(`/pastor/care/${groupId}`);
  revalidatePath("/pastor/hub");
}

function noteFallback(input: unknown, key: string): boolean {
  if (!input || typeof input !== "object") return false;
  const v = (input as Record<string, unknown>)[key];
  return typeof v === "string" ? keywordCrisis(v) : false;
}

export async function submitLeaderCheckinAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await submitLeaderCheckin(user, groupId, input, repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, crisis: noteFallback(input, "note"), error: "invalid" };
  }
}

export async function submitLeaderPrayerAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await submitLeaderPrayer(groupId, user, input, repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, crisis: noteFallback(input, "text"), error: "invalid" };
  }
}

export async function prayForGroupRequestAction(groupId: string, prayerId: string) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await prayForRequest(prayerId, { kind: "leader", user, groupId }, repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false };
  }
}

export async function setPrayerStatusAction(groupId: string, prayerId: string, status: "open" | "answered"): Promise<void> {
  const repo = getRepo();
  const user = await requireUser(repo);
  await setPrayerStatus(groupId, prayerId, status, user, repo);
  revalidateGroup(groupId);
}

export async function createFollowUpAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await createFollowUp(groupId, user, input, "leader", repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function setFollowUpStatusAction(groupId: string, followUpId: string, status: "open" | "done"): Promise<void> {
  const repo = getRepo();
  const user = await requireUser(repo);
  await setFollowUpStatus(followUpId, status, user, repo);
  revalidateGroup(groupId);
}

export async function createCareNoteAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await createCareNote(groupId, user, input, "leader", repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function requestSupportAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const result = await requestSupport(groupId, user, input, repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false };
  }
}

export async function resolveSupportRequestAction(groupId: string, supportRequestId: string): Promise<void> {
  const repo = getRepo();
  const user = await requireUser(repo);
  await resolveSupportRequest(supportRequestId, user, repo);
  revalidateGroup(groupId);
}

export async function createFollowUpFormAction(groupId: string, form: FormData): Promise<void> {
  await createFollowUpAction(groupId, {
    title: String(form.get("title") ?? ""),
    subject: String(form.get("subject") ?? ""),
    dueAt: String(form.get("due_at") ?? ""),
    shareWithPastor: form.get("share_with_pastor") === "on",
  });
}

export async function createCareNoteFormAction(groupId: string, form: FormData): Promise<void> {
  await createCareNoteAction(groupId, {
    title: String(form.get("title") ?? ""),
    body: String(form.get("body") ?? ""),
    subject: String(form.get("subject") ?? ""),
    shareWithPastor: form.get("share_with_pastor") === "on",
  });
}

export async function requestSupportFormAction(groupId: string, form: FormData): Promise<void> {
  await requestSupportAction(groupId, { message: String(form.get("message") ?? "") });
}

export async function setFollowUpStatusFormAction(
  groupId: string,
  followUpId: string,
  status: "open" | "done",
  _form: FormData,
): Promise<void> {
  await setFollowUpStatusAction(groupId, followUpId, status);
}

export async function setPrayerStatusFormAction(
  groupId: string,
  prayerId: string,
  status: "open" | "answered",
  _form: FormData,
): Promise<void> {
  await setPrayerStatusAction(groupId, prayerId, status);
}

export async function resolveSupportRequestFormAction(
  groupId: string,
  supportRequestId: string,
  _form: FormData,
): Promise<void> {
  await resolveSupportRequestAction(groupId, supportRequestId);
}
