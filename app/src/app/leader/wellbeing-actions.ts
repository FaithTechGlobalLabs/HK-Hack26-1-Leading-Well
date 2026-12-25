"use server";

import { revalidatePath } from "next/cache";
import { CBI_PERSONAL_ITEMS } from "@/lib/care/wellbeing";
import {
  giveWellbeingConsent,
  requestLeaderSupport,
  submitWellbeingAssessment,
  WellbeingConsentRequiredError,
  WellbeingUnavailableError,
  WellbeingValidationError,
  withdrawWellbeingConsent,
} from "@/lib/care/wellbeing-service";
import { getRepo } from "@/lib/data";
import { AccessError, requireUser } from "@/lib/services";

export interface WellbeingActionState {
  ok?: boolean;
  error?: string;
  score?: number;
  submittedAt?: string;
}

function errorState(error: unknown): WellbeingActionState {
  if (error instanceof WellbeingConsentRequiredError) return { ok: false, error: "consent" };
  if (error instanceof WellbeingValidationError) return { ok: false, error: "validation" };
  if (error instanceof WellbeingUnavailableError) return { ok: false, error: "unavailable" };
  if (error instanceof AccessError) return { ok: false, error: "forbidden" };
  return { ok: false, error: "generic" };
}

export async function acceptWellbeingConsentAction(
  _prev: WellbeingActionState,
  _form: FormData,
): Promise<WellbeingActionState> {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    await giveWellbeingConsent(user, repo);
    revalidatePath("/leader");
    return { ok: true };
  } catch (error) {
    return errorState(error);
  }
}

export async function withdrawWellbeingConsentAction(
  _prev: WellbeingActionState,
  _form: FormData,
): Promise<WellbeingActionState> {
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    await withdrawWellbeingConsent(user, repo);
    revalidatePath("/leader");
    return { ok: true };
  } catch (error) {
    return errorState(error);
  }
}

export async function submitWellbeingAction(
  _prev: WellbeingActionState,
  form: FormData,
): Promise<WellbeingActionState> {
  const answers: Record<string, unknown> = {};
  for (const item of CBI_PERSONAL_ITEMS) {
    const raw = form.get(`answer_${item.id}`);
    if (raw === null || raw === "") continue;
    answers[item.id] = Number(raw);
  }
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    const saved = await submitWellbeingAssessment(
      user,
      { answers, shareWithPastor: form.get("share_pastor") === "on" },
      repo,
    );
    revalidatePath("/leader");
    revalidatePath("/pastor/care");
    revalidatePath(`/pastor/care/${saved.groupId}`);
    return { ok: true, score: saved.score, submittedAt: saved.submittedAt };
  } catch (error) {
    return errorState(error);
  }
}

export async function requestWellbeingSupportAction(
  _prev: WellbeingActionState,
  form: FormData,
): Promise<WellbeingActionState> {
  const groupId = String(form.get("groupId") ?? "");
  if (!groupId) return { ok: false, error: "invalid" };
  try {
    const repo = getRepo();
    const user = await requireUser(repo);
    await requestLeaderSupport(groupId, user, repo);
    revalidatePath("/leader");
    revalidatePath("/pastor/care");
    revalidatePath(`/pastor/care/${groupId}`);
    return { ok: true };
  } catch (error) {
    return errorState(error);
  }
}
