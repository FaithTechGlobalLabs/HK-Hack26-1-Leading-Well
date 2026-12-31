"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z, ZodError } from "zod";
import { getRepo } from "@/lib/data";
import { getLocale } from "@/i18n/locale";
import { defaultCareRecordTitle } from "@/lib/care/text";
import { weekRange } from "@/lib/pilot/scorecard";
import {
  confirmOutreachForFlag,
  createCareNote,
  createFollowUp,
  createPrayerReachOut,
  OutreachNotConfirmableError,
  requestSupport,
  resolveSupportRequest,
  setFollowUpStatus,
  setPrayerStatus,
  submitLeaderCheckin,
  submitLeaderPrayer,
  incrementLeaderPrayerSupport,
  issueWhatsAppLinkCode,
  revokeWhatsAppLink,
} from "@/lib/care/service";
import { keywordCrisis } from "@/lib/engine/pii";
import { AccessError, requireUser } from "@/lib/services";
import type { FollowUpStatus } from "@/lib/care/types";

function revalidateGroup(groupId: string) {
  revalidatePath(`/leader/care/${groupId}`);
  revalidatePath("/leader");
  revalidatePath("/pastor/care");
  revalidatePath(`/pastor/care/${groupId}`);
  revalidatePath("/pastor/hub");
  revalidatePath("/pastor/scorecard");
  revalidatePath("/ops/pilot");
}

export type ConfirmOutreachActionResult =
  | { ok: true; outreachConfirmedAt: string }
  | { ok: false; error: "unauthorized" | "forbidden" | "not_confirmable" | "failed" };

export async function confirmOutreachAction(evidenceId: string): Promise<ConfirmOutreachActionResult> {
  try {
    const repo = getRepo();
    const user = await repo.getCurrentUser();
    if (!user) return { ok: false, error: "unauthorized" };
    const result = await confirmOutreachForFlag(user, evidenceId, repo);
    revalidatePath("/leader/care/[groupId]", "page");
    revalidatePath("/leader");
    revalidatePath("/pastor/scorecard");
    revalidatePath("/ops/pilot");
    return { ok: true, outreachConfirmedAt: result.outreachConfirmedAt };
  } catch (err) {
    if (err instanceof AccessError) return { ok: false, error: "forbidden" };
    if (err instanceof OutreachNotConfirmableError || err instanceof ZodError) {
      return { ok: false, error: "not_confirmable" };
    }
    console.error("confirmOutreachAction failed");
    return { ok: false, error: "failed" };
  }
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
    const result = await incrementLeaderPrayerSupport(groupId, prayerId, user, repo);
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false };
  }
}

export async function createPrayerReachOutAction(groupId: string, prayerId: string, dueAt: string) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const t = await getTranslations("leaderHub");
    const result = await createPrayerReachOut(
      groupId,
      user,
      prayerId,
      { dueAt, title: t("reachOutTitle") },
      repo,
    );
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, error: "invalid" as const };
  }
}

export async function createPrayerReachOutStateAction(
  groupId: string,
  prayerId: string,
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const v = { due_at: String(form.get("due_at") ?? "") };
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const t = await getTranslations("leaderHub");
    const result = await createPrayerReachOut(
      groupId,
      user,
      prayerId,
      { dueAt: v.due_at, title: t("reachOutTitle") },
      repo,
    );
    if (result.ok) revalidateGroup(groupId);
    return result.ok ? { ok: true } : { ok: false, error: "invalid", values: v };
  } catch {
    return { ok: false, error: "invalid", values: v };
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
    const defaultTitle = defaultCareRecordTitle("follow_up", await getLocale(), new Date().toISOString());
    const result = await createFollowUp(groupId, user, input, "leader", repo, { defaultTitle });
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function setFollowUpStatusAction(groupId: string, followUpId: string, status: FollowUpStatus): Promise<void> {
  const repo = getRepo();
  const user = await requireUser(repo);
  await setFollowUpStatus(followUpId, status, user, repo);
  revalidateGroup(groupId);
}

export async function createCareNoteAction(groupId: string, input: unknown) {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const defaultTitle = defaultCareRecordTitle("care_note", await getLocale(), new Date().toISOString());
    const result = await createCareNote(groupId, user, input, "leader", repo, { defaultTitle });
    if (result.ok) revalidateGroup(groupId);
    return result;
  } catch {
    return { ok: false, error: "invalid" };
  }
}

const guidedFollowUpSchema = z.object({
  groupId: z.string().trim().min(1).max(128),
  itemKey: z.string().trim().min(1).max(200),
  kind: z.enum(["signal", "support_request"]),
  code: z.string().trim().max(64).optional(),
});

export type GuidedFollowUpActionResult =
  | { ok: true; created: boolean }
  | { ok: false; error: "unauthorized" | "forbidden" | "invalid" | "failed" };

export async function createWeeklyGuidedFollowUpAction(input: unknown): Promise<GuidedFollowUpActionResult> {
  const parsed = guidedFollowUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { groupId, itemKey } = parsed.data;
  try {
    const repo = getRepo();
    const user = await repo.getCurrentUser();
    if (!user) return { ok: false, error: "unauthorized" };
    if (user.role !== "leader") return { ok: false, error: "forbidden" };
    const now = new Date().toISOString();
    const defaultTitle = defaultCareRecordTitle("follow_up", await getLocale(), now);
    const result = await createFollowUp(groupId, user, {}, "leader", repo, {
      defaultTitle,
      dedupeKey: `weekly-guided-follow-up:${groupId}:${itemKey}:${weekRange(now).weekStart}`,
    });
    if (!result.ok) return { ok: false, error: "invalid" };
    revalidateGroup(groupId);
    return { ok: true, created: true };
  } catch (err) {
    if (err instanceof AccessError) return { ok: false, error: "forbidden" };
    console.error("createWeeklyGuidedFollowUpAction failed");
    return { ok: false, error: "failed" };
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

export async function startWhatsAppLinkFormAction(groupId: string, _form: FormData): Promise<void> {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    await issueWhatsAppLinkCode(user, groupId, repo);
    revalidateGroup(groupId);
  } catch (err) {
    if (!(err instanceof AccessError)) console.error("whatsappLinkStartAction failed");
  }
}

export async function revokeWhatsAppLinkFormAction(groupId: string, _form: FormData): Promise<void> {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    await revokeWhatsAppLink(user, groupId, repo);
    revalidateGroup(groupId);
  } catch (err) {
    if (!(err instanceof AccessError)) console.error("whatsappLinkRevokeAction failed");
  }
}

export async function setFollowUpStatusFormAction(
  groupId: string,
  followUpId: string,
  status: FollowUpStatus,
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


export interface FormActionState {
  ok?: boolean;
  error?: string;
  values?: Record<string, string>;
}

function values(form: FormData, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    if (key === "share_with_pastor") out[key] = form.get(key) === "on" ? "on" : "";
    else out[key] = String(form.get(key) ?? "");
  }
  return out;
}

export async function createFollowUpStateAction(groupId: string, _prev: FormActionState, form: FormData): Promise<FormActionState> {
  const v = values(form, ["title", "subject", "due_at", "share_with_pastor"]);
  const result = await createFollowUpAction(groupId, {
    title: v.title,
    subject: v.subject,
    dueAt: v.due_at,
    shareWithPastor: v.share_with_pastor === "on",
  });
  return result.ok ? { ok: true } : { ok: false, error: "invalid", values: v };
}

export async function createCareNoteStateAction(groupId: string, _prev: FormActionState, form: FormData): Promise<FormActionState> {
  const v = values(form, ["title", "subject", "body", "share_with_pastor"]);
  const result = await createCareNoteAction(groupId, {
    title: v.title,
    body: v.body,
    subject: v.subject,
    shareWithPastor: v.share_with_pastor === "on",
  });
  return result.ok ? { ok: true } : { ok: false, error: "invalid", values: v };
}

export async function requestSupportStateAction(groupId: string, _prev: FormActionState, form: FormData): Promise<FormActionState> {
  const v = values(form, ["message"]);
  const result = await requestSupportAction(groupId, { message: v.message });
  return result.ok ? { ok: true } : { ok: false, error: "invalid", values: v };
}

export async function resolveSupportStateAction(groupId: string, supportRequestId: string, _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await resolveSupportRequestAction(groupId, supportRequestId);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function setFollowUpStatusStateAction(groupId: string, followUpId: string, status: FollowUpStatus, _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await setFollowUpStatusAction(groupId, followUpId, status);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function setPrayerStatusStateAction(groupId: string, prayerId: string, status: "open" | "answered", _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await setPrayerStatusAction(groupId, prayerId, status);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}
