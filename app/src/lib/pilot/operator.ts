/* eslint-disable @typescript-eslint/no-explicit-any */
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { Evidence } from "../care/types";
import { getRepo, type Repo } from "../data";
import { createSupabaseServiceClient } from "../supabase/admin";
import { createSupabaseServerClient } from "../supabase/server";
import {
  buildPilotScorecard,
  defaultPeriod,
  toScorecardCsv,
  type PilotScorecard,
  type SurveyItemScore,
  type WeeklyScorecard,
} from "./scorecard";
import type { LeaderSurveyAnswers, LeaderSurveyResponse, SurveyPhase } from "./survey";

export const OPERATOR_COOKIE = "pilot_operator";

export function parseOperatorEmails(raw: string | undefined = process.env.PILOT_OPERATOR_EMAILS): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(",").map((e) => e.trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];
}

export function isOperatorEmail(email: string | null | undefined, allowlist: string[] = parseOperatorEmails()): boolean {
  if (!email) return false;
  return allowlist.includes(email.trim().toLowerCase());
}

export interface OperatorSession {
  email: string;
}

export async function getOperatorSession(repo: Repo = getRepo()): Promise<OperatorSession | null> {
  const allowlist = parseOperatorEmails();
  if (repo.kind === "demo") {
    const cookieEmail = (await cookies()).get(OPERATOR_COOKIE)?.value;
    if (!cookieEmail) return null;
    if (!allowlist.length) {
      return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cookieEmail) ? { email: cookieEmail.trim().toLowerCase() } : null;
    }
    return isOperatorEmail(cookieEmail, allowlist) ? { email: cookieEmail.trim().toLowerCase() } : null;
  }
  if (!allowlist.length) return null;
  const { data } = await (await createSupabaseServerClient()).auth.getUser();
  const email = data.user?.email;
  return isOperatorEmail(email, allowlist) ? { email: email!.trim().toLowerCase() } : null;
}

export async function requireOperator(repo: Repo = getRepo()): Promise<OperatorSession> {
  const session = await getOperatorSession(repo);
  if (!session) notFound();
  return session;
}

export interface OperatorChurchScorecard {
  churchId: string;
  churchName: string;
  pilotKey: string | null;
  scorecard: PilotScorecard;
  groupNames?: Record<string, string>;
}

export interface OperatorAggregate {
  flags: number;
  flagsMet48h: number;
  contactRate48h: number | null;
  legacyContactRate48h: number | null;
  leaderConfirmedContactRate48h: number | null;
  leaderConfirmedMet48h: number;
  reachableFlagCount: number;
  openInvitationCount: number;
  openFlags: number;
  weeks: WeeklyScorecard[];
  survey: {
    invitedLeaders: number;
    beforeCount: number;
    afterCount: number;
    matchedPairs: number;
    matchedRate: number | null;
    items: SurveyItemScore[];
  };
}

export interface OperatorData {
  period: { start: string; end: string };
  churches: OperatorChurchScorecard[];
  aggregate: OperatorAggregate;
}

function meanOrNull(values: number[]): number | null {
  if (!values.length) return null;
  return Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(2));
}

export function aggregateOperatorScorecards(entries: OperatorChurchScorecard[]): OperatorAggregate {
  const flags = entries.reduce((s, e) => s + e.scorecard.flags.length, 0);
  const flagsMet48h = entries.reduce((s, e) => s + e.scorecard.flagsMet48h, 0);
  const openFlags = entries.reduce((s, e) => s + e.scorecard.openFlags.length, 0);

  const weekMap = new Map<string, WeeklyScorecard>();
  for (const e of entries) {
    for (const w of e.scorecard.weeks) {
      const cur = weekMap.get(w.weekStart) ?? {
        weekStart: w.weekStart,
        weekEnd: w.weekEnd,
        activeLeaders: 0,
        leadersCheckedIn: 0,
        leaderCheckinRate: null,
        memberPrayers: 0,
        answeredPrayers: 0,
        prayedCount: 0,
        activeGroups: 0,
        activeGroupsWithPrayer: 0,
        prayerActivityRate: null,
      };
      cur.activeLeaders += w.activeLeaders;
      cur.leadersCheckedIn += w.leadersCheckedIn;
      cur.memberPrayers += w.memberPrayers;
      cur.answeredPrayers += w.answeredPrayers;
      cur.prayedCount += w.prayedCount;
      cur.activeGroups += w.activeGroups;
      cur.activeGroupsWithPrayer += w.activeGroupsWithPrayer;
      weekMap.set(w.weekStart, cur);
    }
  }
  const weeks = [...weekMap.values()]
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((w) => ({
      ...w,
      leaderCheckinRate: w.activeLeaders ? Number((w.leadersCheckedIn / w.activeLeaders).toFixed(4)) : null,
      prayerActivityRate: w.activeGroups ? Number((w.activeGroupsWithPrayer / w.activeGroups).toFixed(4)) : null,
    }));

  const itemKeys = entries[0]?.scorecard.survey.items.map((i) => i.itemKey) ?? [];
  const items: SurveyItemScore[] = itemKeys.map((itemKey) => {
    const before: number[] = [];
    const after: number[] = [];
    for (const e of entries) {
      const item = e.scorecard.survey.items.find((i) => i.itemKey === itemKey);
      if (item?.beforeMean != null) before.push(item.beforeMean);
      if (item?.afterMean != null) after.push(item.afterMean);
    }
    const bm = meanOrNull(before);
    const am = meanOrNull(after);
    return { itemKey, beforeMean: bm, afterMean: am, delta: bm != null && am != null ? Number((am - bm).toFixed(2)) : null };
  });

  const invitedLeaders = entries.reduce((s, e) => s + e.scorecard.survey.invitedLeaders, 0);
  const matchedPairs = entries.reduce((s, e) => s + e.scorecard.survey.matchedPairs, 0);
  const leaderConfirmedMet48h = entries.reduce((s, e) => s + (e.scorecard.outreach?.met48hCount ?? 0), 0);
  const reachableFlagCount = entries.reduce((s, e) => s + (e.scorecard.outreach?.reachableCount ?? 0), 0);
  const openInvitationCount = entries.reduce((s, e) => s + (e.scorecard.outreach?.openInvitationCount ?? 0), 0);
  const legacyContactRate48h = flags ? Number((flagsMet48h / flags).toFixed(4)) : null;

  return {
    flags,
    flagsMet48h,
    contactRate48h: legacyContactRate48h,
    legacyContactRate48h,
    leaderConfirmedContactRate48h: reachableFlagCount ? Number((leaderConfirmedMet48h / reachableFlagCount).toFixed(4)) : null,
    leaderConfirmedMet48h,
    reachableFlagCount,
    openInvitationCount,
    openFlags,
    weeks,
    survey: {
      invitedLeaders,
      beforeCount: entries.reduce((s, e) => s + e.scorecard.survey.beforeCount, 0),
      afterCount: entries.reduce((s, e) => s + e.scorecard.survey.afterCount, 0),
      matchedPairs,
      matchedRate: invitedLeaders ? Number((matchedPairs / invitedLeaders).toFixed(4)) : null,
      items,
    },
  };
}

function rowToEvidence(row: any): Evidence {
  const payload = row.payload ?? {};
  const evidence: any = {
    ...payload,
    id: row.id,
    dedupeKey: row.dedupe_key,
    churchId: row.church_id,
    groupId: row.group_id,
    kind: row.kind,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    source: row.source,
    consentVersion: row.consent_version ?? null,
  };
  if (row.kind === "prayer") evidence.prayedCount = Number(row.prayed_count ?? evidence.prayedCount ?? 0);
  return evidence as Evidence;
}

function rowToSurvey(row: any): LeaderSurveyResponse {
  return {
    id: row.id,
    churchId: row.church_id,
    groupId: row.group_id,
    leaderId: row.leader_id,
    phase: row.phase as SurveyPhase,
    cycleKey: row.cycle_key,
    answers: row.answers as LeaderSurveyAnswers,
    comment: row.comment ?? null,
    submittedAt: row.submitted_at,
  };
}

export async function loadOperatorData(
  repo: Repo = getRepo(),
  period: { start: string; end: string } = defaultPeriod(),
): Promise<OperatorData> {
  const churches: OperatorChurchScorecard[] = [];
  if (repo.kind === "demo") {
    const list = repo.listPilotChurches ? await repo.listPilotChurches() : [];
    for (const c of list) {
      const scorecard = repo.getPilotScorecard ? await repo.getPilotScorecard(c.id, period) : null;
      const groupNames = repo.listGroupNames ? await repo.listGroupNames(c.id) : {};
      if (scorecard) churches.push({ churchId: c.id, churchName: c.name, pilotKey: c.pilotKey, scorecard, groupNames });
    }
  } else {
    const admin = createSupabaseServiceClient();
    const { data: churchRows, error } = await admin
      .from("churches")
      .select("id, name, pilot_key")
      .eq("pilot_active", true)
      .order("name");
    if (error) throw new Error(error.message ?? String(error));
    for (const c of (churchRows ?? []) as any[]) {
      const [ev, prof, grp, surv] = await Promise.all([
        admin.from("care_evidence").select("*").eq("church_id", c.id),
        admin.from("profiles").select("user_id, role").eq("church_id", c.id),
        admin.from("groups").select("id, name").eq("church_id", c.id),
        admin.from("pilot_leader_surveys").select("*").eq("church_id", c.id).order("submitted_at"),
      ]);
      for (const res of [ev, prof, grp, surv]) if (res.error) throw new Error(res.error.message ?? String(res.error));
      const groupNames = Object.fromEntries(((grp.data ?? []) as any[]).map((g) => [g.id, g.name ?? g.id]));
      const scorecard = buildPilotScorecard({
        churchId: c.id,
        periodStart: period.start,
        periodEnd: period.end,
        evidence: ((ev.data ?? []) as any[]).map(rowToEvidence),
        leaders: ((prof.data ?? []) as any[]).map((p) => ({ userId: p.user_id, role: p.role })),
        groups: ((grp.data ?? []) as any[]).map((g) => ({ id: g.id })),
        surveys: ((surv.data ?? []) as any[]).map(rowToSurvey),
      });
      churches.push({ churchId: c.id, churchName: c.name, pilotKey: c.pilot_key ?? null, scorecard, groupNames });
    }
  }
  const aggregate = aggregateOperatorScorecards(churches);
  return { period, churches, aggregate };
}

export function toOperatorCsv(data: OperatorData): string {
  const lines: string[] = [];
  for (const c of data.churches) {
    lines.push(`# church,${c.churchId},${c.churchName.replace(/,/g, " ")}`);
    lines.push(toScorecardCsv(c.scorecard).trimEnd());
    lines.push("");
  }
  const a = data.aggregate;
  lines.push("# aggregate");
  lines.push(
    "section,flags,flagsMet48h,contactRate48h,legacyContactRate48h,leaderConfirmedContactRate48h,leaderConfirmedMet48h,reachableFlagCount,openInvitationCount,metricBasis,openFlags,invitedLeaders,matchedPairs,matchedRate",
  );
  lines.push(
    [
      "aggregate",
      a.flags,
      a.flagsMet48h,
      a.contactRate48h ?? "",
      a.legacyContactRate48h ?? "",
      a.leaderConfirmedContactRate48h ?? "",
      a.leaderConfirmedMet48h,
      a.reachableFlagCount,
      a.openInvitationCount,
      "leader-confirmed",
      a.openFlags,
      a.survey.invitedLeaders,
      a.survey.matchedPairs,
      a.survey.matchedRate ?? "",
    ].join(","),
  );
  lines.push("section,weekStart,activeLeaders,leadersCheckedIn,leaderCheckinRate,memberPrayers,answeredPrayers,prayedCount,activeGroups,activeGroupsWithPrayer,prayerActivityRate");
  for (const w of a.weeks) {
    lines.push(
      [
        "aggregate_week",
        w.weekStart,
        w.activeLeaders,
        w.leadersCheckedIn,
        w.leaderCheckinRate ?? "",
        w.memberPrayers,
        w.answeredPrayers,
        w.prayedCount,
        w.activeGroups,
        w.activeGroupsWithPrayer,
        w.prayerActivityRate ?? "",
      ].join(","),
    );
  }
  lines.push("section,itemKey,beforeMean,afterMean,delta");
  for (const i of a.survey.items) {
    lines.push(["aggregate_survey_item", i.itemKey, i.beforeMean ?? "", i.afterMean ?? "", i.delta ?? ""].join(","));
  }
  return lines.join("\n") + "\n";
}
