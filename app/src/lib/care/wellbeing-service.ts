import { randomUUID } from "node:crypto";
import { getRepo, type AppUser, type Church, type Group, type Repo } from "../data";
import { AccessError } from "../services";
import { visibleTimeline, type CareViewer } from "./privacy";
import { requireCareRepo, requestSupport } from "./service";
import type { CheckinEvidence, Evidence } from "./types";
import {
  aggregateLeaderWellbeing,
  buildGrowthInsights,
  buildWellbeingTrend,
  CBI_CITATION,
  CBI_PERSONAL_ITEMS,
  CBI_RESPONSE_OPTIONS,
  isWellbeingAnswer,
  isWellbeingCheckInDue,
  scoreCbiPersonal,
  toPartnerWellbeingCsv,
  WELLBEING_CADENCE_DAYS,
  WELLBEING_CONSENT_VERSION,
  type CbiItem,
  type CbiItemId,
  type CbiResponseOption,
  type GrowthInsights,
  type LeaderWellbeingAggregate,
  type WellbeingAnswer,
  type WellbeingAssessment,
  type WellbeingConsent,
  type WellbeingRepo,
  type WellbeingTrend,
} from "./wellbeing";

export class WellbeingUnavailableError extends Error {
  constructor() {
    super("Wellbeing insights are unavailable");
  }
}

export class WellbeingConsentRequiredError extends AccessError {
  constructor() {
    super("Wellbeing consent required");
  }
}

export class WellbeingValidationError extends Error {
  constructor(message = "Invalid wellbeing submission") {
    super(message);
  }
}

export function requireWellbeingRepo(repo: Repo = getRepo()): WellbeingRepo {
  if (!repo.wellbeing) throw new WellbeingUnavailableError();
  return repo.wellbeing;
}

function toIso(now?: string | Date): string {
  if (typeof now === "string") return now;
  if (now instanceof Date) return now.toISOString();
  return new Date().toISOString();
}

function requireLeader(user: AppUser): void {
  if (user.role !== "leader") throw new AccessError("Leader role required");
}

function requirePastor(user: AppUser): void {
  if (user.role !== "pastor") throw new AccessError("Pastor role required");
}

function isActiveConsent(consent: WellbeingConsent | null): consent is WellbeingConsent {
  return !!consent && consent.consentVersion === WELLBEING_CONSENT_VERSION && consent.withdrawnAt == null;
}

function bySubmittedAsc(a: Pick<WellbeingAssessment, "submittedAt">, b: Pick<WellbeingAssessment, "submittedAt">): number {
  const ta = Date.parse(a.submittedAt);
  const tb = Date.parse(b.submittedAt);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a.submittedAt.localeCompare(b.submittedAt);
  return ta - tb;
}

export interface LeaderWellbeingConsentState {
  active: boolean;
  version: string | null;
  acceptedAt: string | null;
  withdrawnAt: string | null;
}

export interface LeaderWellbeingData {
  consent: LeaderWellbeingConsentState;
  due: boolean;
  assessments: WellbeingAssessment[];
  latest: WellbeingAssessment | null;
  trend: WellbeingTrend;
  items: readonly CbiItem[];
  options: readonly CbiResponseOption[];
  citation: string;
  consentVersion: string;
  cadenceDays: number;
}

export async function getLeaderWellbeing(
  user: AppUser,
  repo: Repo,
  now?: string | Date,
): Promise<LeaderWellbeingData> {
  requireLeader(user);
  const wellbeing = requireWellbeingRepo(repo);
  const nowIso = toIso(now);
  const [consent, rows] = await Promise.all([
    wellbeing.getWellbeingConsent(user.id),
    wellbeing.listLeaderWellbeingAssessments(user.id),
  ]);
  const assessments = [...rows].sort(bySubmittedAsc);
  const latest = assessments.length ? assessments[assessments.length - 1] : null;
  return {
    consent: {
      active: isActiveConsent(consent),
      version: consent?.consentVersion ?? null,
      acceptedAt: consent?.acceptedAt ?? null,
      withdrawnAt: consent?.withdrawnAt ?? null,
    },
    due: isWellbeingCheckInDue(latest?.submittedAt ?? null, nowIso),
    assessments,
    latest,
    trend: buildWellbeingTrend(assessments),
    items: CBI_PERSONAL_ITEMS,
    options: CBI_RESPONSE_OPTIONS,
    citation: CBI_CITATION,
    consentVersion: WELLBEING_CONSENT_VERSION,
    cadenceDays: WELLBEING_CADENCE_DAYS,
  };
}

export async function giveWellbeingConsent(
  user: AppUser,
  repo: Repo,
  now?: string | Date,
): Promise<WellbeingConsent> {
  requireLeader(user);
  const wellbeing = requireWellbeingRepo(repo);
  return wellbeing.acceptWellbeingConsent({
    leaderId: user.id,
    churchId: user.church_id,
    consentVersion: WELLBEING_CONSENT_VERSION,
    acceptedAt: toIso(now),
  });
}

export async function withdrawWellbeingConsent(
  user: AppUser,
  repo: Repo,
  now?: string | Date,
): Promise<WellbeingConsent | null> {
  requireLeader(user);
  const wellbeing = requireWellbeingRepo(repo);
  const existing = await wellbeing.getWellbeingConsent(user.id);
  if (!existing) return null;
  if (!existing.withdrawnAt) {
    await wellbeing.withdrawWellbeingConsent(user.id, toIso(now));
  }
  return wellbeing.getWellbeingConsent(user.id);
}

export interface SubmitWellbeingInput {
  answers: Record<string, unknown>;
  shareWithPastor?: boolean;
}

function parseCbiAnswers(raw: unknown): Record<CbiItemId, WellbeingAnswer> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new WellbeingValidationError("Answers are required");
  }
  const record = raw as Record<string, unknown>;
  const answers = {} as Record<CbiItemId, WellbeingAnswer>;
  for (const item of CBI_PERSONAL_ITEMS) {
    const value = record[item.id];
    if (!isWellbeingAnswer(value)) {
      throw new WellbeingValidationError(`All 6 CBI items are required with valid response values (${item.id})`);
    }
    answers[item.id] = value;
  }
  return answers;
}

export async function submitWellbeingAssessment(
  user: AppUser,
  input: SubmitWellbeingInput,
  repo: Repo,
  now?: string | Date,
): Promise<WellbeingAssessment> {
  requireLeader(user);
  const wellbeing = requireWellbeingRepo(repo);
  const consent = await wellbeing.getWellbeingConsent(user.id);
  if (!isActiveConsent(consent)) throw new WellbeingConsentRequiredError();

  const answers = parseCbiAnswers(input?.answers);
  const scored = scoreCbiPersonal(answers);
  if (!scored) throw new WellbeingValidationError("At least 3 CBI items must be answered");

  const groups = await repo.listGroups(user);
  const group = groups.find((g) => g.leader_id === user.id && g.church_id === user.church_id);
  if (!group) throw new AccessError("Group not found");

  const assessment: WellbeingAssessment = {
    id: randomUUID(),
    churchId: group.church_id,
    groupId: group.id,
    leaderId: user.id,
    answers,
    score: scored.score,
    submittedAt: toIso(now),
    shareWithPastor: input.shareWithPastor === true,
    consentVersion: WELLBEING_CONSENT_VERSION,
  };
  return wellbeing.saveWellbeingAssessment(assessment);
}

/** Leader asks for support without a message; the attention queue shows name + time only. */
export async function requestLeaderSupport(
  groupId: string,
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<{ ok: boolean }> {
  requireLeader(user);
  return requestSupport(groupId, user, "", repo);
}

export interface PastorSharedWellbeingResult {
  score: number;
  submittedAt: string;
  sharedBy: "leader";
}

export interface PastorWellbeingView {
  group: Group;
  church: Church | null;
  sharedAssessments: PastorSharedWellbeingResult[];
  churchAggregate: LeaderWellbeingAggregate;
  growth: GrowthInsights;
}

export async function getPastorWellbeingView(
  user: AppUser,
  repo: Repo,
  groupId: string,
): Promise<PastorWellbeingView> {
  requirePastor(user);
  const wellbeing = requireWellbeingRepo(repo);
  const care = requireCareRepo(repo);
  const group = await repo.getGroup(groupId);
  if (!group || group.church_id !== user.church_id) throw new AccessError("Group not found");

  const [church, churchAssessments, evidence] = await Promise.all([
    repo.getChurch(user.church_id),
    wellbeing.listWellbeingAssessments(user.church_id),
    care.listGroupEvidence(group.id),
  ]);

  const churchScoped = churchAssessments.filter((a) => a.churchId === user.church_id);
  // Default-private: only assessments the leader explicitly shared with the pastor
  // may appear as individual results. The church aggregate is de-identified and
  // suppressed below 5 distinct leaders, so it may include private assessments.
  const shared = churchScoped.filter((a) => a.shareWithPastor === true).sort(bySubmittedAsc);
  const sharedAssessments: PastorSharedWellbeingResult[] = shared
    .filter((a) => a.groupId === group.id)
    .map((a) => ({ score: a.score, submittedAt: a.submittedAt, sharedBy: "leader" }));

  const viewer: CareViewer = { role: "pastor", userId: user.id, groupId: group.id };
  const timeline = visibleTimeline(viewer, evidence);
  const memberCheckins: CheckinEvidence[] = timeline.flatMap((projected) => {
    if (projected.redacted || projected.evidence.kind !== "checkin") return [];
    const item = projected.evidence;
    return item.author.role === "member" ? [item] : [];
  });

  return {
    group,
    church,
    sharedAssessments,
    churchAggregate: aggregateLeaderWellbeing(churchScoped),
    growth: buildGrowthInsights(memberCheckins),
  };
}

export interface FounderChurchWellbeing {
  churchId: string;
  churchName: string;
  consentingLeaders: number;
  assessments: number;
  leaderAggregate: LeaderWellbeingAggregate;
  growth: GrowthInsights;
}

export interface FounderWellbeingReport {
  churches: FounderChurchWellbeing[];
  partnerCsv: string;
}

/**
 * Operator/founder view: named churches for the founder UI, counts and floored
 * aggregates only (no leader ids, names, emails or per-leader scores), plus a
 * de-identified partner CSV with no church identifiers.
 */
export async function getFounderWellbeingReport(repo: Repo = getRepo()): Promise<FounderWellbeingReport> {
  const wellbeing = requireWellbeingRepo(repo);
  const pilotChurches = repo.listPilotChurches ? await repo.listPilotChurches() : [];

  const allAssessments: WellbeingAssessment[] = [];
  const allMemberCheckins: CheckinEvidence[] = [];
  const churches: FounderChurchWellbeing[] = [];
  let totalConsentingLeaders = 0;
  let totalAssessments = 0;

  for (const church of pilotChurches) {
    const [consents, assessments, evidence] = await Promise.all([
      wellbeing.listWellbeingConsents(church.id),
      wellbeing.listWellbeingAssessments(church.id),
      repo.care ? repo.care.listChurchEvidence(church.id) : Promise.resolve<Evidence[]>([]),
    ]);
    const consentingLeaders = new Set(
      consents
        .filter(
          (c) =>
            c.churchId === church.id &&
            c.consentVersion === WELLBEING_CONSENT_VERSION &&
            c.withdrawnAt == null,
        )
        .map((c) => c.leaderId),
    ).size;
    const memberCheckins = evidence.filter(
      (e): e is CheckinEvidence => e.kind === "checkin" && e.author.role === "member",
    );
    allAssessments.push(...assessments);
    allMemberCheckins.push(...memberCheckins);
    totalConsentingLeaders += consentingLeaders;
    totalAssessments += assessments.length;
    churches.push({
      churchId: church.id,
      churchName: church.name,
      consentingLeaders,
      assessments: assessments.length,
      leaderAggregate: aggregateLeaderWellbeing(assessments),
      growth: buildGrowthInsights(memberCheckins),
    });
  }

  churches.sort((a, b) => a.churchName.localeCompare(b.churchName));
  const partnerCsv = toPartnerWellbeingCsv({
    consentingLeaders: totalConsentingLeaders,
    assessments: totalAssessments,
    leaderAggregate: aggregateLeaderWellbeing(allAssessments),
    growth: buildGrowthInsights(allMemberCheckins),
  });
  return { churches, partnerCsv };
}
