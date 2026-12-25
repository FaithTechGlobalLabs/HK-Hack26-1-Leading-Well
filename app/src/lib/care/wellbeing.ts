import { MIN_COHORT } from "./engine";
import type { CheckinEvidence } from "./types";

/**
 * Leader Wellbeing & Growth Insights domain (demo-only).
 *
 * Wording is a private capacity & sustainability reflection, not a diagnosis.
 * Item text and response options are reproduced verbatim from the official
 * Copenhagen Burnout Inventory (CBI) English version, Personal Burnout scale.
 */

export type CbiItemId =
  | "tired"
  | "physically_exhausted"
  | "emotionally_exhausted"
  | "cant_take_it"
  | "worn_out"
  | "weak_illness";

export interface CbiItem {
  id: CbiItemId;
  text: string;
}

export const CBI_PERSONAL_ITEMS: readonly CbiItem[] = [
  { id: "tired", text: "How often do you feel tired?" },
  { id: "physically_exhausted", text: "How often are you physically exhausted?" },
  { id: "emotionally_exhausted", text: "How often are you emotionally exhausted?" },
  { id: "cant_take_it", text: 'How often do you think: "I can\'t take it anymore"?' },
  { id: "worn_out", text: "How often do you feel worn out?" },
  { id: "weak_illness", text: "How often do you feel weak and susceptible to illness?" },
];

export type WellbeingAnswer = 0 | 25 | 50 | 75 | 100;

export interface CbiResponseOption {
  value: WellbeingAnswer;
  label: string;
}

export const CBI_RESPONSE_OPTIONS: readonly CbiResponseOption[] = [
  { value: 100, label: "Always" },
  { value: 75, label: "Often" },
  { value: 50, label: "Sometimes" },
  { value: 25, label: "Seldom" },
  { value: 0, label: "Never/almost never" },
];

export const CBI_CITATION =
  "Copenhagen Burnout Inventory (CBI) Personal Burnout scale: Borritz M et al. 2006 (Scand J Public Health 34:49-58); Kristensen TS et al. 2005 (Work & Stress 19(3):192-207).";

export const WELLBEING_CONSENT_VERSION = "2026-12-wellbeing-1";
export const WELLBEING_CADENCE_DAYS = 30;
export const LEADER_WELLBEING_MIN_RESPONDENTS = 5;
export const WELLBEING_TREND_MIN_POINTS = 3;
export const GROWTH_MIN_COHORT = MIN_COHORT;

const DAY_MS = 86_400_000;
const VALID_ANSWERS = new Set<number>(CBI_RESPONSE_OPTIONS.map((option) => option.value));

export interface WellbeingAssessment {
  id: string;
  churchId: string;
  groupId: string;
  leaderId: string;
  answers: Record<CbiItemId, WellbeingAnswer>;
  score: number;
  submittedAt: string;
  shareWithPastor: boolean;
  consentVersion: string;
}

export interface WellbeingConsent {
  leaderId: string;
  churchId: string;
  consentVersion: string;
  acceptedAt: string;
  withdrawnAt: string | null;
}

export interface WellbeingConsentInput {
  leaderId: string;
  churchId: string;
  consentVersion: string;
  acceptedAt: string;
}

export interface WellbeingRepo {
  /** Latest consent record for a leader, regardless of version or withdrawal. */
  getWellbeingConsent(leaderId: string): Promise<WellbeingConsent | null>;
  listWellbeingConsents(churchId: string): Promise<WellbeingConsent[]>;
  acceptWellbeingConsent(input: WellbeingConsentInput): Promise<WellbeingConsent>;
  withdrawWellbeingConsent(leaderId: string, withdrawnAt: string): Promise<void>;
  listWellbeingAssessments(churchId: string): Promise<WellbeingAssessment[]>;
  listLeaderWellbeingAssessments(leaderId: string): Promise<WellbeingAssessment[]>;
  saveWellbeingAssessment(assessment: WellbeingAssessment): Promise<WellbeingAssessment>;
}

export function isWellbeingAnswer(value: unknown): value is WellbeingAnswer {
  return typeof value === "number" && VALID_ANSWERS.has(value);
}

export type CbiAnswerInput = Partial<Record<CbiItemId, WellbeingAnswer | null | undefined>>;

/**
 * Personal Burnout score: average of the answered items (0-100), no reverse scoring.
 * Fewer than 3 answered items is a non-responder. Any non-null value outside the
 * five response options is rejected.
 */
export function scoreCbiPersonal(answers: CbiAnswerInput): { score: number; answered: number } | null {
  if (!answers || typeof answers !== "object") return null;
  const record = answers as Record<string, unknown>;
  let sum = 0;
  let answered = 0;
  for (const item of CBI_PERSONAL_ITEMS) {
    const value = record[item.id];
    if (value === undefined || value === null) continue;
    if (!isWellbeingAnswer(value)) {
      throw new RangeError(`Invalid CBI response value for ${item.id}: ${String(value)}`);
    }
    sum += value;
    answered += 1;
  }
  if (answered < 3) return null;
  return { score: sum / answered, answered };
}

function timeAsc(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a.localeCompare(b);
  return ta - tb;
}

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function isWellbeingCheckInDue(
  lastSubmittedAt: string | null | undefined,
  now: string | Date = new Date(),
): boolean {
  if (!lastSubmittedAt) return true;
  const lastMs = Date.parse(lastSubmittedAt);
  if (Number.isNaN(lastMs)) return true;
  const nowMs = typeof now === "string" ? Date.parse(now) : now.getTime();
  if (Number.isNaN(nowMs)) return false;
  return nowMs - lastMs >= WELLBEING_CADENCE_DAYS * DAY_MS;
}

export interface WellbeingTrendPoint {
  submittedAt: string;
  score: number;
}

export interface WellbeingTrend {
  visible: boolean;
  points: WellbeingTrendPoint[];
}

export function buildWellbeingTrend(
  assessments: readonly Pick<WellbeingAssessment, "submittedAt" | "score">[],
): WellbeingTrend {
  const points = assessments
    .map((a) => ({ submittedAt: a.submittedAt, score: a.score }))
    .sort((a, b) => timeAsc(a.submittedAt, b.submittedAt));
  return { visible: points.length >= WELLBEING_TREND_MIN_POINTS, points };
}

export interface LeaderWellbeingAggregateOptions {
  minRespondents?: number;
}

export type LeaderWellbeingAggregate =
  | { suppressed: true; respondents: number }
  | { suppressed: false; respondents: number; averageScore: number };

/**
 * Latest assessment per distinct leader, then suppress when fewer than the floor
 * have responded. Never carries leader ids, names or per-leader scores.
 */
export function aggregateLeaderWellbeing(
  assessments: readonly Pick<WellbeingAssessment, "leaderId" | "submittedAt" | "score">[],
  opts: LeaderWellbeingAggregateOptions = {},
): LeaderWellbeingAggregate {
  const minRespondents = opts.minRespondents ?? LEADER_WELLBEING_MIN_RESPONDENTS;
  const latest = new Map<string, Pick<WellbeingAssessment, "leaderId" | "submittedAt" | "score">>();
  for (const assessment of assessments) {
    const current = latest.get(assessment.leaderId);
    if (!current || timeAsc(current.submittedAt, assessment.submittedAt) <= 0) {
      latest.set(assessment.leaderId, assessment);
    }
  }
  const respondents = latest.size;
  if (respondents === 0 || respondents < minRespondents) return { suppressed: true, respondents };
  const total = [...latest.values()].reduce((sum, a) => sum + a.score, 0);
  return { suppressed: false, respondents, averageScore: round1(total / respondents) };
}

export type GrowthDimension = "walk" | "prayer" | "fellowship" | "peace";
export type GrowthDimensions = Record<GrowthDimension, number>;
export type GrowthCheckin = Pick<CheckinEvidence, "answers" | "themes">;

export interface GrowthInsights {
  suppressed: boolean;
  checkins: number;
  dimensions: GrowthDimensions | null;
  themes: { tag: string; count: number }[];
}

const GROWTH_DIMENSIONS: readonly GrowthDimension[] = ["walk", "prayer", "fellowship", "peace"];

/**
 * Aggregates visible member check-ins (walk/prayer/fellowship/peace pulse and
 * themes). Suppressed below the cohort floor so small groups cannot be inferred.
 */
export function buildGrowthInsights(
  checkins: readonly GrowthCheckin[],
  opts: { minCohort?: number } = {},
): GrowthInsights {
  const minCohort = opts.minCohort ?? GROWTH_MIN_COHORT;
  const count = checkins.length;
  if (count === 0 || count < minCohort) {
    return { suppressed: true, checkins: count, dimensions: null, themes: [] };
  }
  const dimensions = {} as GrowthDimensions;
  for (const dimension of GROWTH_DIMENSIONS) {
    dimensions[dimension] = round1(
      checkins.reduce((sum, c) => sum + c.answers[dimension], 0) / count,
    );
  }
  const themeCounts = new Map<string, number>();
  for (const c of checkins) {
    for (const [tag, weight] of Object.entries(c.themes ?? {})) {
      if (!Number.isFinite(weight) || weight <= 0) continue;
      themeCounts.set(tag, (themeCounts.get(tag) ?? 0) + weight);
    }
  }
  const themes = [...themeCounts.entries()]
    .map(([tag, themeCount]) => ({ tag, count: themeCount }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  return { suppressed: false, checkins: count, dimensions, themes };
}

export interface PartnerWellbeingSummary {
  consentingLeaders: number;
  assessments: number;
  leaderAggregate: LeaderWellbeingAggregate;
  growth: GrowthInsights;
}

export const PARTNER_WELLBEING_CSV_HEADER = "metric,value,respondents,suppressed";

function csvCell(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * De-identified partner CSV: one combined row set of counts and averages.
 * The caller passes only aggregate numbers; no church, group, leader or member
 * identifiers (and no emails) can appear in the output.
 */
export function toPartnerWellbeingCsv(summary: PartnerWellbeingSummary): string {
  const { leaderAggregate, growth } = summary;
  const rows: (string | number | boolean)[][] = [
    ["leaders_consented", summary.consentingLeaders, summary.consentingLeaders, false],
    ["wellbeing_assessments", summary.assessments, leaderAggregate.respondents, false],
    [
      "leader_wellbeing_average",
      leaderAggregate.suppressed ? "" : leaderAggregate.averageScore,
      leaderAggregate.respondents,
      leaderAggregate.suppressed,
    ],
    ["growth_checkins", growth.checkins, growth.checkins, false],
    ...GROWTH_DIMENSIONS.map((dimension): (string | number | boolean)[] => [
      `growth_${dimension}`,
      growth.suppressed || !growth.dimensions ? "" : growth.dimensions[dimension],
      growth.checkins,
      growth.suppressed,
    ]),
  ];
  return [PARTNER_WELLBEING_CSV_HEADER, ...rows.map((row) => row.map(csvCell).join(","))].join("\n") + "\n";
}
