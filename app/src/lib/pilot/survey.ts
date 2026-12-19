import { scrubPII } from "../engine/pii";

export type SurveyPhase = "before" | "after";

export const LEADER_SURVEY_ITEMS = [
  { key: "confidence_support", en: "I feel confident supporting a member who is struggling.", zh: "我有信心關顧正在掙扎的組員。" },
  { key: "awareness_wellbeing", en: "I am aware of how my group is doing overall.", zh: "我了解小組整體的近況。" },
  { key: "crisis_clarity", en: "I know what to do after a crisis flag appears.", zh: "出現危機提示後，我知道該怎樣做。" },
  { key: "church_support", en: "I feel supported by my church in this care role.", zh: "我在這關顧角色中感到教會的支持。" },
  { key: "prep_burden", en: "Preparing for group time takes a manageable amount of effort.", zh: "預備小組聚會的時間負擔是可接受的。" },
  { key: "overall_satisfaction", en: "Overall, I am satisfied with the care tools.", zh: "整體而言，我對關顧工具有信心和滿意。" },
] as const;

export type SurveyItemKey = (typeof LEADER_SURVEY_ITEMS)[number]["key"];
export type LeaderSurveyAnswers = Record<SurveyItemKey, number>;

export interface LeaderSurveyResponse {
  id: string;
  churchId: string;
  groupId: string;
  leaderId: string;
  phase: SurveyPhase;
  cycleKey: string;
  answers: LeaderSurveyAnswers;
  comment: string | null;
  submittedAt: string;
}

export interface PilotTiming {
  pilotStartedAt: string | null;
  afterSurveyAt: string | null;
}

export interface LeaderSurveyDraft {
  churchId: string;
  groupId: string;
  leaderId: string;
  phase: SurveyPhase;
  cycleKey: string;
  answers: LeaderSurveyAnswers;
  comment?: string | null;
  submittedAt?: string;
}

export const SURVEY_ITEM_KEYS = LEADER_SURVEY_ITEMS.map((i) => i.key);

export function cycleKeyFrom(pilotStartedAt: string): string {
  const d = new Date(pilotStartedAt);
  return Number.isNaN(d.getTime()) ? pilotStartedAt.slice(0, 10) : d.toISOString().slice(0, 10);
}

export function timingFromChurch(church: { pilot_started_at?: string | null; after_survey_at?: string | null } | null | undefined): PilotTiming {
  return { pilotStartedAt: church?.pilot_started_at ?? null, afterSurveyAt: church?.after_survey_at ?? null };
}

/** Current phase for the church; null before the pilot starts or when no pilot timing exists. */
export function phaseFor(timing: PilotTiming, now: string | Date = new Date().toISOString()): SurveyPhase | null {
  if (!timing.pilotStartedAt) return null;
  const nowMs = Date.parse(typeof now === "string" ? now : now.toISOString());
  const startMs = Date.parse(timing.pilotStartedAt);
  if (Number.isNaN(startMs) || Number.isNaN(nowMs) || nowMs < startMs) return null;
  if (timing.afterSurveyAt) {
    const afterMs = Date.parse(timing.afterSurveyAt);
    if (!Number.isNaN(afterMs) && nowMs >= afterMs) return "after";
  }
  return "before";
}

export function isPhaseOpen(phase: SurveyPhase, timing: PilotTiming, now: string | Date = new Date().toISOString()): boolean {
  if (!timing.pilotStartedAt) return false;
  const nowMs = Date.parse(typeof now === "string" ? now : now.toISOString());
  const startMs = Date.parse(timing.pilotStartedAt);
  if (Number.isNaN(nowMs) || Number.isNaN(startMs) || nowMs < startMs) return false;
  if (phase === "before") {
    if (!timing.afterSurveyAt) return true;
    const afterMs = Date.parse(timing.afterSurveyAt);
    return Number.isNaN(afterMs) || nowMs < afterMs;
  }
  if (!timing.afterSurveyAt) return false;
  const afterMs = Date.parse(timing.afterSurveyAt);
  return !Number.isNaN(afterMs) && nowMs >= afterMs;
}

export function validateLeaderSurveyAnswers(
  raw: unknown,
): { ok: true; answers: LeaderSurveyAnswers } | { ok: false; error: "required" | "range" } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "required" };
  const source = raw as Record<string, unknown>;
  const answers = {} as LeaderSurveyAnswers;
  for (const key of SURVEY_ITEM_KEYS) {
    const value = source[key];
    if (typeof value !== "number" || !Number.isFinite(value)) return { ok: false, error: "required" };
    if (!Number.isInteger(value) || value < 1 || value > 5) return { ok: false, error: "range" };
    answers[key] = value;
  }
  return { ok: true, answers };
}

export function scrubSurveyComment(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim().slice(0, 1000);
  if (!trimmed) return null;
  return scrubPII(trimmed).text || null;
}

/** Pure upsert: one row per leader, phase and cycle; resubmission updates the existing row. */
export function upsertLeaderSurveyRow(
  rows: LeaderSurveyResponse[],
  draft: LeaderSurveyDraft,
  newId: () => string = () => crypto.randomUUID(),
  now: () => string = () => new Date().toISOString(),
): { rows: LeaderSurveyResponse[]; response: LeaderSurveyResponse } {
  const comment = draft.comment === undefined ? null : scrubSurveyComment(draft.comment);
  const idx = rows.findIndex((r) => r.leaderId === draft.leaderId && r.phase === draft.phase && r.cycleKey === draft.cycleKey);
  const submittedAt = draft.submittedAt ?? now();
  if (idx >= 0) {
    const existing = rows[idx];
    const response: LeaderSurveyResponse = {
      ...existing,
      churchId: draft.churchId,
      groupId: draft.groupId,
      answers: { ...draft.answers },
      comment,
      submittedAt,
    };
    const next = rows.slice();
    next[idx] = response;
    return { rows: next, response };
  }
  const response: LeaderSurveyResponse = {
    id: newId(),
    churchId: draft.churchId,
    groupId: draft.groupId,
    leaderId: draft.leaderId,
    phase: draft.phase,
    cycleKey: draft.cycleKey,
    answers: { ...draft.answers },
    comment,
    submittedAt,
  };
  return { rows: [...rows, response], response };
}
