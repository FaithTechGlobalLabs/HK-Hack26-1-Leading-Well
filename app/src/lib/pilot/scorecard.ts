import type { Evidence } from "../care/types";
import type { LeaderSurveyResponse, SurveyItemKey } from "./survey";
import { SURVEY_ITEM_KEYS } from "./survey";

export const SCORECARD_THRESHOLDS = {
  contact48h: 1,
  leaderCheckinRate: 0.8,
  prayerActivityRate: 0.8,
  matchedSurveyRate: 0.8,
} as const;

const HK_OFFSET_MS = 8 * 3600 * 1000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function hkParts(iso: string) {
  const d = new Date(Date.parse(iso) + HK_OFFSET_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() };
}

function hkDateToIso(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m, d) - HK_OFFSET_MS).toISOString();
}

export function mondayStart(iso: string): string {
  const p = hkParts(iso);
  const diff = (p.dow + 6) % 7;
  return hkDateToIso(p.y, p.m, p.d - diff);
}

export function weekRange(anchorIso: string): { weekStart: string; weekEnd: string } {
  const weekStart = mondayStart(anchorIso);
  const weekEnd = new Date(Date.parse(weekStart) + 7 * DAY_MS).toISOString();
  return { weekStart, weekEnd };
}

export function weeksBetween(periodStart: string, periodEnd: string): { weekStart: string; weekEnd: string }[] {
  const out: { weekStart: string; weekEnd: string }[] = [];
  let cur = mondayStart(periodStart);
  const endMs = Date.parse(periodEnd);
  while (Date.parse(cur) < endMs && out.length < 400) {
    const r = weekRange(cur);
    out.push(r);
    cur = r.weekEnd;
  }
  return out;
}

export function dateInputValue(iso: string): string {
  const p = hkParts(iso);
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function isoFromDateInput(value: string, edge: "start" | "end"): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]) + (edge === "end" ? 1 : 0);
  return hkDateToIso(y, month, day);
}

export function defaultPeriod(nowIso = new Date().toISOString()): { start: string; end: string } {
  const end = new Date(Date.parse(mondayStart(nowIso)) + 7 * DAY_MS).toISOString();
  const start = new Date(Date.parse(end) - 28 * DAY_MS).toISOString();
  return { start, end };
}

export function periodFromQuery(start: string | null | undefined, end: string | null | undefined, nowIso = new Date().toISOString()) {
  const fallback = defaultPeriod(nowIso);
  const s = start ? isoFromDateInput(start, "start") : null;
  const e = end ? isoFromDateInput(end, "end") : null;
  if (s && e && Date.parse(s) < Date.parse(e)) return { start: s, end: e };
  return fallback;
}

export type FlagKind = "crisis_checkin" | "support_request";

export interface FlagOutcome {
  flagId: string;
  kind: FlagKind;
  groupId: string;
  createdAt: string;
  firstContactAt: string | null;
  hoursToFirstContact: number | null;
  met48h: boolean;
  open: boolean;
}

export interface WeeklyScorecard {
  weekStart: string;
  weekEnd: string;
  activeLeaders: number;
  leadersCheckedIn: number;
  leaderCheckinRate: number | null;
  memberPrayers: number;
  answeredPrayers: number;
  prayedCount: number;
  activeGroups: number;
  activeGroupsWithPrayer: number;
  prayerActivityRate: number | null;
}

export interface SurveyItemScore {
  itemKey: SurveyItemKey;
  beforeMean: number | null;
  afterMean: number | null;
  delta: number | null;
}

export interface SurveyScorecard {
  invitedLeaders: number;
  beforeCount: number;
  afterCount: number;
  matchedPairs: number;
  matchedRate: number | null;
  items: SurveyItemScore[];
}

export interface LegacyContactSummary {
  flagCount: number;
  flagsMet48h: number;
  contactRate48h: number | null;
  openFlags: number;
}

export type ReachableFlagKind = "crisis_checkin" | "contact_request" | "member_follow_up";

export interface OutreachFlagOutcome {
  flagId: string;
  kind: ReachableFlagKind;
  groupId: string;
  createdAt: string;
  outreachConfirmedAt: string | null;
  hoursToConfirmation: number | null;
  met48h: boolean;
}

export interface LeaderOutreachSummary {
  metricLabel: "leader-confirmed";
  reachableCount: number;
  met48hCount: number;
  unconfirmedCount: number;
  contactRate48h: number | null;
  openInvitationCount: number;
  legacyOnlyMetCount: number;
  flags: OutreachFlagOutcome[];
}

export interface SupportResponseSummary {
  count: number;
  resolvedWithin48h: number;
  rate48h: number | null;
  medianHoursToResolve: number | null;
}

export interface PilotScorecard {
  churchId: string;
  periodStart: string;
  periodEnd: string;
  // Top-level flags/openFlags/flagsMet48h/contactRate48h stay legacy values during the parallel cycle.
  flags: FlagOutcome[];
  openFlags: FlagOutcome[];
  flagsMet48h: number;
  contactRate48h: number | null;
  // Optional on the type only so legacy-only literal fixtures still compile; buildPilotScorecard always sets all three.
  legacy?: LegacyContactSummary;
  outreach?: LeaderOutreachSummary;
  supportResponse?: SupportResponseSummary;
  weeks: WeeklyScorecard[];
  survey: SurveyScorecard;
}

export interface ScorecardInput {
  churchId: string;
  periodStart: string;
  periodEnd: string;
  evidence: Evidence[];
  leaders: { userId: string; role: string }[];
  groups: { id: string }[];
  surveys: LeaderSurveyResponse[];
}

function inRange(iso: string, startMs: number, endMs: number): boolean {
  const t = Date.parse(iso);
  return !Number.isNaN(t) && t >= startMs && t < endMs;
}

export function buildLegacyContact(
  input: ScorecardInput,
  startMs: number = Date.parse(input.periodStart),
  endMs: number = Date.parse(input.periodEnd),
) {
  // Min of per-row minimums equals min over all group candidate timestamps >= flag time; binary search avoids O(flags x contacts).
  const candidatesByGroup = new Map<string, number[]>();
  const pushCandidate = (value: string | null | undefined, list: number[]) => {
    if (!value) return;
    const t = Date.parse(value);
    if (!Number.isNaN(t)) list.push(t);
  };
  const rawCandidates = new Map<string, number[]>();
  for (const e of input.evidence) {
    if (e.kind !== "care_note" && e.kind !== "follow_up") continue;
    const arr = rawCandidates.get(e.groupId) ?? [];
    if (e.kind === "care_note") {
      pushCandidate( e.createdAt, arr);
    } else {
      pushCandidate( e.createdAt, arr);
      pushCandidate( e.contactedAt, arr);
      pushCandidate( e.completedAt, arr);
      for (const entry of e.statusHistory ?? []) {
        if (entry.status === "contacted" || entry.status === "done") pushCandidate( entry.at, arr);
      }
    }
    rawCandidates.set(e.groupId, arr);
  }
  for (const [gid, arr] of rawCandidates) {
    arr.sort((a, b) => a - b);
    candidatesByGroup.set(gid, arr);
  }

  const flags: FlagOutcome[] = input.evidence
    .filter((e) => (e.kind === "checkin" && e.crisis) || e.kind === "support_request")
    .filter((e) => inRange(e.createdAt, startMs, endMs))
    .map((flag) => {
      const ft = Date.parse(flag.createdAt);
      const sorted = candidatesByGroup.get(flag.groupId ?? "");
      let first: number | null = null;
      if (sorted?.length) {
        let lo = 0;
        let hi = sorted.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (sorted[mid] < ft) lo = mid + 1;
          else hi = mid;
        }
        if (lo < sorted.length) first = sorted[lo];
      }
      const hours = first == null ? null : (first - ft) / HOUR_MS;
      return {
        flagId: flag.id,
        kind: (flag.kind === "checkin" ? "crisis_checkin" : "support_request") as FlagKind,
        groupId: flag.groupId ?? "",
        createdAt: flag.createdAt,
        firstContactAt: first == null ? null : new Date(first).toISOString(),
        hoursToFirstContact: hours == null ? null : Number(hours.toFixed(4)),
        met48h: first != null && first <= ft + 48 * HOUR_MS,
        open: first == null,
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const openFlags = flags.filter((f) => f.open);
  const flagsMet48h = flags.filter((f) => f.met48h).length;
  return {
    flags,
    openFlags,
    flagsMet48h,
    contactRate48h: flags.length ? Number((flagsMet48h / flags.length).toFixed(4)) : null,
  };
}

function buildLeaderOutreach(evidence: Evidence[], startMs: number, endMs: number, legacyFlags: FlagOutcome[]): LeaderOutreachSummary {
  const outreachFlags: OutreachFlagOutcome[] = [];
  let reachableCount = 0;
  let met48hCount = 0;
  let unconfirmedCount = 0;
  let openInvitationCount = 0;

  for (const e of evidence) {
    if (!inRange(e.createdAt, startMs, endMs)) continue;
    let kind: ReachableFlagKind | null = null;
    let confRaw: string | null | undefined;
    if (e.kind === "checkin" && e.author.role === "member" && (e.crisis || e.wantsContact)) {
      if (e.author.shareWithLeader === true) {
        kind = e.crisis ? "crisis_checkin" : "contact_request";
      } else {
        openInvitationCount++;
      }
      confRaw = e.outreachConfirmedAt;
    } else if (e.kind === "follow_up" && typeof e.subject === "string" && e.subject.trim() !== "") {
      kind = "member_follow_up";
      confRaw = e.outreachConfirmedAt;
    }
    if (!kind) continue;

    reachableCount++;
    const ft = Date.parse(e.createdAt);
    const confMs = typeof confRaw === "string" ? Date.parse(confRaw) : NaN;
    const validConf = Number.isFinite(confMs) && confMs >= ft;
    const outreachConfirmedAt = validConf && typeof confRaw === "string" ? confRaw : null;
    const met48h = validConf && confMs <= ft + 48 * HOUR_MS;
    if (outreachConfirmedAt === null) unconfirmedCount++;
    if (met48h) met48hCount++;
    outreachFlags.push({
      flagId: e.id,
      kind,
      groupId: e.groupId ?? "",
      createdAt: e.createdAt,
      outreachConfirmedAt,
      hoursToConfirmation: validConf ? Number(((confMs - ft) / HOUR_MS).toFixed(4)) : null,
      met48h,
    });
  }

  outreachFlags.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.flagId.localeCompare(b.flagId));
  const metIds = new Set(outreachFlags.filter((f) => f.met48h).map((f) => f.flagId));
  return {
    metricLabel: "leader-confirmed",
    reachableCount,
    met48hCount,
    unconfirmedCount,
    contactRate48h: reachableCount ? Number((met48hCount / reachableCount).toFixed(4)) : null,
    openInvitationCount,
    legacyOnlyMetCount: legacyFlags.filter((f) => f.met48h && !metIds.has(f.flagId)).length,
    flags: outreachFlags,
  };
}

function buildSupportResponse(evidence: Evidence[], startMs: number, endMs: number): SupportResponseSummary {
  let count = 0;
  let resolvedWithin48h = 0;
  const hoursList: number[] = [];
  for (const e of evidence) {
    if (e.kind !== "support_request" || !inRange(e.createdAt, startMs, endMs)) continue;
    count++;
    const ct = Date.parse(e.createdAt);
    const rt = e.resolvedAt ? Date.parse(e.resolvedAt) : NaN;
    if (e.status === "resolved" && Number.isFinite(rt) && rt >= ct) {
      hoursList.push((rt - ct) / HOUR_MS);
      if (rt <= ct + 48 * HOUR_MS) resolvedWithin48h++;
    }
  }
  hoursList.sort((a, b) => a - b);
  const mid = hoursList.length >> 1;
  const median =
    hoursList.length === 0
      ? null
      : hoursList.length % 2 === 1
        ? hoursList[mid]
        : (hoursList[mid - 1] + hoursList[mid]) / 2;
  return {
    count,
    resolvedWithin48h,
    rate48h: count ? Number((resolvedWithin48h / count).toFixed(4)) : null,
    medianHoursToResolve: median == null ? null : Number(median.toFixed(4)),
  };
}

export function buildPilotScorecard(input: ScorecardInput): PilotScorecard {
  const startMs = Date.parse(input.periodStart);
  const endMs = Date.parse(input.periodEnd);
  const legacyContact = buildLegacyContact(input, startMs, endMs);
  const legacy: LegacyContactSummary = {
    flagCount: legacyContact.flags.length,
    flagsMet48h: legacyContact.flagsMet48h,
    contactRate48h: legacyContact.contactRate48h,
    openFlags: legacyContact.openFlags.length,
  };
  const outreach = buildLeaderOutreach(input.evidence, startMs, endMs, legacyContact.flags);
  const supportResponse = buildSupportResponse(input.evidence, startMs, endMs);

  const leaderIds = new Set(input.leaders.filter((l) => l.role === "leader").map((l) => l.userId));
  const activeLeaders = leaderIds.size;
  const weeks: WeeklyScorecard[] = weeksBetween(input.periodStart, input.periodEnd).map(({ weekStart, weekEnd }) => {
    const ws = Date.parse(weekStart);
    const we = Date.parse(weekEnd);
    const weekEvidence = input.evidence.filter((e) => inRange(e.createdAt, ws, we));
    const checkedLeaders = new Set<string>();
    for (const e of weekEvidence) {
      if (e.kind === "checkin" && e.author.role === "leader" && leaderIds.has(e.author.userId)) checkedLeaders.add(e.author.userId);
    }
    const prayers = weekEvidence.filter((e): e is Extract<Evidence, { kind: "prayer" }> => e.kind === "prayer");
    const memberPrayers = prayers.filter((p) => p.author.role === "member").length;
    const answeredPrayers = prayers.filter((p) => p.status === "answered" && p.answeredAt && inRange(p.answeredAt, ws, we)).length;
    const prayedCount = prayers.reduce((s, p) => s + (p.prayedCount ?? 0), 0);
    const activeGroupIds = new Set<string>();
    for (const e of weekEvidence) {
      const gid = "groupId" in e ? e.groupId : null;
      if (gid) activeGroupIds.add(gid);
    }
    const perGroup = new Map<string, { member: number; prayed: number }>();
    for (const p of prayers) {
      if (!p.groupId) continue;
      const cur = perGroup.get(p.groupId) ?? { member: 0, prayed: 0 };
      if (p.author.role === "member") cur.member++;
      cur.prayed += p.prayedCount ?? 0;
      perGroup.set(p.groupId, cur);
    }
    const groupsWithPrayer = [...perGroup.values()].filter((g) => g.member >= 1 || g.prayed >= 3).length;
    return {
      weekStart,
      weekEnd,
      activeLeaders,
      leadersCheckedIn: checkedLeaders.size,
      leaderCheckinRate: activeLeaders ? Number((checkedLeaders.size / activeLeaders).toFixed(4)) : null,
      memberPrayers,
      answeredPrayers,
      prayedCount,
      activeGroups: activeGroupIds.size,
      activeGroupsWithPrayer: groupsWithPrayer,
      prayerActivityRate: activeGroupIds.size ? Number((groupsWithPrayer / activeGroupIds.size).toFixed(4)) : null,
    };
  });

  const periodSurveys = input.surveys.filter((s) => inRange(s.submittedAt, startMs, endMs));
  const keyOf = (s: LeaderSurveyResponse) => `${s.leaderId}::${s.cycleKey}`;
  const beforeBy = new Map<string, LeaderSurveyResponse>();
  const afterBy = new Map<string, LeaderSurveyResponse>();
  for (const s of periodSurveys) {
    if (s.phase === "before") beforeBy.set(keyOf(s), s);
    else afterBy.set(keyOf(s), s);
  }
  const matchedKeys = [...beforeBy.keys()].filter((k) => afterBy.has(k));
  const items: SurveyItemScore[] = SURVEY_ITEM_KEYS.map((itemKey) => {
    if (!matchedKeys.length) return { itemKey, beforeMean: null, afterMean: null, delta: null };
    const beforeMean = matchedKeys.reduce((sum, k) => sum + beforeBy.get(k)!.answers[itemKey], 0) / matchedKeys.length;
    const afterMean = matchedKeys.reduce((sum, k) => sum + afterBy.get(k)!.answers[itemKey], 0) / matchedKeys.length;
    return {
      itemKey,
      beforeMean: Number(beforeMean.toFixed(2)),
      afterMean: Number(afterMean.toFixed(2)),
      delta: Number((afterMean - beforeMean).toFixed(2)),
    };
  });
  const invitedLeaders = activeLeaders;
  const survey: SurveyScorecard = {
    invitedLeaders,
    beforeCount: beforeBy.size,
    afterCount: afterBy.size,
    matchedPairs: matchedKeys.length,
    matchedRate: invitedLeaders ? Number((matchedKeys.length / invitedLeaders).toFixed(4)) : null,
    items,
  };

  return {
    churchId: input.churchId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    flags: legacyContact.flags,
    openFlags: legacyContact.openFlags,
    flagsMet48h: legacyContact.flagsMet48h,
    contactRate48h: legacyContact.contactRate48h,
    legacy,
    outreach,
    supportResponse,
    weeks,
    survey,
  };
}

function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toScorecardCsv(scorecard: PilotScorecard): string {
  const lines: string[] = [];
  lines.push("section,flagId,kind,groupId,createdAt,firstContactAt,hoursToFirstContact,met48h,open");
  for (const f of scorecard.flags) {
    lines.push(["flag", f.flagId, f.kind, f.groupId, f.createdAt, f.firstContactAt ?? "", f.hoursToFirstContact ?? "", f.met48h, f.open].map(csvCell).join(","));
  }
  lines.push("");
  lines.push("section,weekStart,weekEnd,activeLeaders,leadersCheckedIn,leaderCheckinRate,memberPrayers,answeredPrayers,prayedCount,activeGroups,activeGroupsWithPrayer,prayerActivityRate");
  for (const w of scorecard.weeks) {
    lines.push(
      [
        "week",
        w.weekStart,
        w.weekEnd,
        w.activeLeaders,
        w.leadersCheckedIn,
        w.leaderCheckinRate ?? "",
        w.memberPrayers,
        w.answeredPrayers,
        w.prayedCount,
        w.activeGroups,
        w.activeGroupsWithPrayer,
        w.prayerActivityRate ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  lines.push("");
  lines.push(
    "section,invitedLeaders,beforeCount,afterCount,matchedPairs,matchedRate,legacyContactRate48h,legacyFlagsMet48h,legacyFlagCount,leaderConfirmedContactRate48h,leaderConfirmedMet48h,reachableFlagCount,openInvitationCount,legacyOnlyMetCount,supportResolvedRate48h,metricBasis",
  );
  const legacyRate = scorecard.legacy ? scorecard.legacy.contactRate48h : scorecard.contactRate48h;
  const legacyMet = scorecard.legacy ? scorecard.legacy.flagsMet48h : scorecard.flagsMet48h;
  const legacyCount = scorecard.legacy ? scorecard.legacy.flagCount : scorecard.flags.length;
  lines.push(
    [
      "survey",
      scorecard.survey.invitedLeaders,
      scorecard.survey.beforeCount,
      scorecard.survey.afterCount,
      scorecard.survey.matchedPairs,
      scorecard.survey.matchedRate ?? "",
      legacyRate ?? "",
      legacyMet,
      legacyCount,
      scorecard.outreach?.contactRate48h ?? "",
      scorecard.outreach?.met48hCount ?? 0,
      scorecard.outreach?.reachableCount ?? 0,
      scorecard.outreach?.openInvitationCount ?? 0,
      scorecard.outreach?.legacyOnlyMetCount ?? 0,
      scorecard.supportResponse?.rate48h ?? "",
      scorecard.outreach?.metricLabel ?? "leader-confirmed",
    ]
      .map(csvCell)
      .join(","),
  );
  lines.push("");
  lines.push("section,itemKey,beforeMean,afterMean,delta");
  for (const i of scorecard.survey.items) {
    lines.push(["survey_item", i.itemKey, i.beforeMean ?? "", i.afterMean ?? "", i.delta ?? ""].map(csvCell).join(","));
  }
  return lines.join("\n") + "\n";
}
