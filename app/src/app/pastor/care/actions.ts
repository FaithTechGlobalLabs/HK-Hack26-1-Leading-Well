"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "@/i18n/locale";
import { createFollowUp, createManualHubRecord, importConnectorCsv, resolveSupportRequest, setFollowUpStatus } from "@/lib/care/service";
import { defaultCareRecordTitle } from "@/lib/care/text";
import type { RowError } from "@/lib/care/connectors";
import type { FollowUpStatus, ImportConnectorId } from "@/lib/care/types";
import { getRepo } from "@/lib/data";
import { AccessError, requireUser } from "@/lib/services";

export interface ImportState {
  imported?: number;
  skipped?: number;
  errors?: RowError[];
  error?: string;
}

const MAX_CSV_BYTES = 512 * 1024;

async function requirePastor() {
  const repo = getRepo();
  const user = await requireUser(repo);
  if (user.role !== "pastor") throw new AccessError("Pastor role required");
  return { repo, user };
}

function revalidateAll(groupId?: string) {
  revalidatePath("/pastor/hub");
  revalidatePath("/pastor/care");
  revalidatePath("/pastor");
  revalidatePath("/leader");
  if (groupId) {
    revalidatePath(`/pastor/care/${groupId}`);
    revalidatePath(`/leader/care/${groupId}`);
  }
}

export async function importConnectorAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  try {
    const { repo, user } = await requirePastor();
    const connectorId = String(form.get("connector") ?? "") as ImportConnectorId;
    const file = form.get("file");
    let csv = String(form.get("csv") ?? "");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_CSV_BYTES) return { error: "too_large" };
      csv = await file.text();
    }
    if (!csv.trim()) return { error: "empty" };
    const result = await importConnectorCsv(user, connectorId, csv, repo);
    if (result.error) return { error: result.error };
    revalidateAll();
    return { imported: result.imported, skipped: result.skipped, errors: result.errors };
  } catch {
    return { error: "unavailable" };
  }
}

export async function createHubFollowUpAction(form: FormData): Promise<void> {
  const { repo, user } = await requirePastor();
  const groupId = String(form.get("groupId") ?? "");
  const defaultTitle = defaultCareRecordTitle("follow_up", await getLocale(), new Date().toISOString());
  await createFollowUp(
    groupId,
    user,
    {
      title: String(form.get("title") ?? ""),
      subject: String(form.get("subject") ?? ""),
      dueAt: String(form.get("due_at") ?? ""),
      shareWithPastor: form.get("share_with_pastor") === "on",
    },
    "pastor",
    repo,
    { defaultTitle },
  );
  revalidateAll(groupId);
}

export async function setHubFollowUpStatusAction(id: string, status: FollowUpStatus): Promise<void> {
  const { repo, user } = await requirePastor();
  const result = await setFollowUpStatus(id, status, user, repo);
  revalidateAll(result.groupId);
}

export async function setHubFollowUpStatusFormAction(id: string, status: FollowUpStatus, _form: FormData): Promise<void> {
  await setHubFollowUpStatusAction(id, status);
}

export async function resolveSupportRequestAction(groupId: string, supportRequestId: string): Promise<void> {
  const { repo, user } = await requirePastor();
  await resolveSupportRequest(supportRequestId, user, repo);
  revalidateAll(groupId);
}

export async function resolveSupportRequestFormAction(
  groupId: string,
  supportRequestId: string,
  _form: FormData,
): Promise<void> {
  await resolveSupportRequestAction(groupId, supportRequestId);
}

export async function createHubManualAction(form: FormData): Promise<void> {
  const { repo, user } = await requirePastor();
  const groupId = String(form.get("groupId") ?? "");
  await createManualHubRecord(
    user,
    {
      groupId,
      kind: String(form.get("kind") ?? "care_note"),
      title: String(form.get("title") ?? ""),
      body: String(form.get("body") ?? ""),
      subject: String(form.get("subject") ?? ""),
      dueAt: String(form.get("due_at") ?? ""),
      shareWithPastor: form.get("share_with_pastor") === "on",
    },
    repo,
  );
  revalidateAll(groupId);
}


export interface FormActionState {
  ok?: boolean;
  error?: string;
  values?: Record<string, string>;
}

function formValues(form: FormData, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) out[key] = String(form.get(key) ?? "");
  return out;
}

export async function createHubFollowUpStateAction(_prev: FormActionState, form: FormData): Promise<FormActionState> {
  const v = formValues(form, ["title", "subject", "due_at"]);
  v.share_with_pastor = form.get("share_with_pastor") === "on" ? "on" : "";
  try {
    const { repo, user } = await requirePastor();
    const groupId = String(form.get("groupId") ?? "");
    const defaultTitle = defaultCareRecordTitle("follow_up", await getLocale(), new Date().toISOString());
    const result = await createFollowUp(
      groupId,
      user,
      { title: v.title, subject: v.subject, dueAt: v.due_at, shareWithPastor: form.get("share_with_pastor") === "on" },
      "pastor",
      repo,
      { defaultTitle },
    );
    if (!result?.ok) return { ok: false, error: "invalid", values: v };
    revalidateAll(groupId);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid", values: v };
  }
}

export async function setHubFollowUpStatusStateAction(id: string, status: FollowUpStatus, _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await setHubFollowUpStatusAction(id, status);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function resolveSupportStateAction(groupId: string, supportRequestId: string, _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await resolveSupportRequestAction(groupId, supportRequestId);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function createHubManualStateAction(_prev: FormActionState, form: FormData): Promise<FormActionState> {
  const v = formValues(form, ["groupId", "kind", "title", "subject", "due_at", "body"]);
  try {
    await createHubManualAction(form);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid", values: v };
  }
}
