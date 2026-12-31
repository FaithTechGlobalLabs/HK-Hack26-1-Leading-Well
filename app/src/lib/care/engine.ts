import { buildCareSummary } from "./text";
import {
  prayerSeverityOf,
  type AnalyzedEvidence,
  type AttendanceEvidence,
  type CareAnalysis,
  type CheckinEvidence,
  type PrayerEvidence,
  type PulseAnswers,
  type PulseWeek,
  type Severity,
  type Signal,
  type SuggestionCode,
} from "./types";

export const WINDOW_DAYS = 28;
export const HALF = 14;
export const MIN_COHORT = 3;
export const LOW_COMPOSITE = 2.0;
export const TREND_DROP = 0.75;
export const TREND_CEILING = 3.0;
export const CRISIS_DAYS = 14;
export const SUPPORT_DAYS = 14;
export const PRAYER_SEVERITY_DAYS = 14;
export const FOLLOWUP_WARN_DAYS = 7;
export const FOLLOWUP_CONCERN_DAYS = 14;
export const ATTENDANCE_MIN_PRIOR = 5;
export const ATTENDANCE_WARN_DROP = 0.25;
export const ATTENDANCE_CONCERN_DROP = 0.4;

const DAY = 86_400_000;

export interface AnalyzeOptions {
  now: string;
  scope?: "leader" | "pastor";
  windowDays?: number;
}

const LEVEL_RANK: Record<Severity, number> = { ok: 0, watch: 1, concern: 2, crisis: 3 };
export const SIGNAL_ORDER: Record<Signal["code"], number> = {
  crisis: 0,
  support_request: 1,
  prayer_concern: 2,
  contact_request: 3,
  prayer_watch: 4,
  low_trend: 5,
  leader_capacity: 6,
  attendance_drop: 7,
  overdue_follow_ups: 8,
};

export function composite(answers: PulseAnswers): number {
  return (answers.walk + answers.prayer + answers.fellowship + answers.peace) / 4;
}

function within(occurredAt: string, nowMs: number, days: number): boolean {
  const t = Date.parse(occurredAt);
  if (Number.isNaN(t)) return false;
  return t <= nowMs && nowMs - t <= days * DAY;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function attendanceRate(row: AttendanceEvidence): number {
  return row.invited && row.invited > 0 ? row.attended / row.invited : row.attended;
}

export function analyzeCare(evidence: readonly AnalyzedEvidence[], opts: AnalyzeOptions): CareAnalysis {
  const nowMs = Date.parse(opts.now);
  const windowDays = opts.windowDays ?? WINDOW_DAYS;
  const scope = opts.scope ?? "pastor";
  const windowStart = nowMs - windowDays * DAY;
  const inWindow = (iso: string) => {
    const t = Date.parse(iso);
    return !Number.isNaN(t) && t <= nowMs && t >= windowStart;
  };

  const checkins = evidence.filter((e): e is CheckinEvidence => e.kind === "checkin");
  const windowCheckins = checkins.filter((c) => inWindow(c.occurredAt));
  const recentStart = nowMs - HALF * DAY;
  const priorStart = nowMs - WINDOW_DAYS * DAY;
  const recentCheckins = checkins.filter((c) => {
    const t = Date.parse(c.occurredAt);
    return t <= nowMs && t >= recentStart;
  });
  const priorCheckins = checkins.filter((c) => {
    const t = Date.parse(c.occurredAt);
    return t < recentStart && t >= priorStart;
  });

  const signals: Signal[] = [];

  const crisisIds = evidence
    .filter(
      (e) =>
        (e.kind === "checkin" || e.kind === "prayer") &&
        (e.kind === "prayer" ? prayerSeverityOf(e) === "crisis" : e.crisis) &&
        within(e.occurredAt, nowMs, CRISIS_DAYS),
    )
    .map((e) => e.id);
  if (crisisIds.length) signals.push({ code: "crisis", level: "crisis", evidenceIds: crisisIds });

  const supportIds = evidence
    .filter((e) => e.kind === "support_request" && e.status === "open" && within(e.occurredAt, nowMs, SUPPORT_DAYS))
    .map((e) => e.id);
  if (supportIds.length) signals.push({ code: "support_request", level: "concern", evidenceIds: supportIds });

  const prayersInWindow = (tier: "watch" | "concern" | "crisis"): PrayerEvidence[] =>
    evidence.filter(
      (e): e is PrayerEvidence =>
        e.kind === "prayer" && prayerSeverityOf(e) === tier && within(e.occurredAt, nowMs, PRAYER_SEVERITY_DAYS),
    );
  const concernPrayersRecent = prayersInWindow("concern");
  if (concernPrayersRecent.length) {
    signals.push({
      code: "prayer_concern",
      level: "concern",
      evidenceIds: concernPrayersRecent.filter((p) => !p.aggregateOnly).map((p) => p.id),
      count: concernPrayersRecent.length,
    });
  }

  const contactIds = checkins
    .filter((c) => c.wantsContact && within(c.occurredAt, nowMs, SUPPORT_DAYS))
    .map((c) => c.id);
  if (contactIds.length) signals.push({ code: "contact_request", level: "watch", evidenceIds: contactIds });

  const watchPrayersRecent = prayersInWindow("watch");
  if (watchPrayersRecent.length) {
    signals.push({
      code: "prayer_watch",
      level: "watch",
      evidenceIds: watchPrayersRecent.filter((p) => !p.aggregateOnly).map((p) => p.id),
      count: watchPrayersRecent.length,
    });
  }

  const recentCount = recentCheckins.length;
  const recentAvg = recentCount ? mean(recentCheckins.map((c) => composite(c.answers))) : 0;
  const priorCount = priorCheckins.length;
  const priorAvg = priorCount ? mean(priorCheckins.map((c) => composite(c.answers))) : null;
  const lowRecent = recentCheckins.filter((c) => composite(c.answers) <= LOW_COMPOSITE).length;
  const lowRatio = recentCount ? lowRecent / recentCount : 0;
  if (
    recentCount >= MIN_COHORT &&
    (lowRatio >= 0.5 ||
      (priorCount >= MIN_COHORT && priorAvg != null && recentAvg <= priorAvg - TREND_DROP && recentAvg <= TREND_CEILING))
  ) {
    signals.push({
      code: "low_trend",
      level: "concern",
      evidenceIds: recentCheckins.map((c) => c.id),
      recentAvg,
      priorAvg,
      recentCount,
      lowRatio,
    });
  }

  if (scope === "leader") {
    const leaderCheckins = checkins
      .filter((c): c is CheckinEvidence & { author: { role: "leader"; userId: string; displayName: string; shareWithPastor: boolean } } => c.author.role === "leader")
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    const latestTwo = leaderCheckins.slice(0, 2);
    const capacities = latestTwo.map((c) => c.answers.capacity).filter((v): v is NonNullable<typeof v> => v != null);
    if (latestTwo.length >= 2 && capacities.length === 2 && mean(capacities) <= 2.0) {
      signals.push({ code: "leader_capacity", level: "watch", evidenceIds: latestTwo.map((c) => c.id), count: 2 });
    }
  }

  const attendance = evidence.filter((e): e is AttendanceEvidence => e.kind === "attendance");
  const kinds = [...new Set(attendance.map((a) => a.eventKind))];
  for (const eventKind of kinds) {
    const rows = attendance
      .filter((a) => a.eventKind === eventKind)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    const recent = rows.filter((r) => within(r.occurredAt, nowMs, WINDOW_DAYS)).slice(-2);
    if (recent.length < 2) continue;
    const recentFirstTime = Date.parse(recent[0].occurredAt);
    const prior = rows
      .filter((r) => {
        const t = Date.parse(r.occurredAt);
        return t < recentFirstTime && t >= nowMs - 56 * DAY;
      })
      .slice(-2);
    if (prior.length < 2) continue;
    const usingRates = prior.every((r) => r.invited != null && r.invited > 0) || recent.every((r) => r.invited != null && r.invited > 0);
    const priorAvg = mean(prior.map(attendanceRate));
    const recentAvg = mean(recent.map(attendanceRate));
    const threshold = usingRates ? 0.5 : ATTENDANCE_MIN_PRIOR;
    if (priorAvg < threshold || priorAvg <= 0) continue;
    const dropPct = (priorAvg - recentAvg) / priorAvg;
    if (dropPct >= ATTENDANCE_CONCERN_DROP) {
      signals.push({
        code: "attendance_drop",
        level: "concern",
        evidenceIds: recent.map((r) => r.id),
        eventKind,
        priorAvg,
        recentAvg,
        dropPct,
      });
    } else if (dropPct >= ATTENDANCE_WARN_DROP) {
      signals.push({
        code: "attendance_drop",
        level: "watch",
        evidenceIds: recent.map((r) => r.id),
        eventKind,
        priorAvg,
        recentAvg,
        dropPct,
      });
    }
  }

  const overdue = evidence.filter(
    (e) =>
      e.kind === "follow_up" &&
      (e.status === "open" || e.status === "contacted") &&
      Date.parse(e.dueAt) < nowMs,
  );
  if (overdue.length) {
    const oldestDays = Math.floor(Math.max(...overdue.map((f) => (nowMs - Date.parse((f as { dueAt: string }).dueAt)) / DAY)));
    const level = overdue.length >= 2 || oldestDays >= FOLLOWUP_CONCERN_DAYS ? "concern" : oldestDays >= FOLLOWUP_WARN_DAYS ? "watch" : null;
    if (level) {
      signals.push({
        code: "overdue_follow_ups",
        level,
        evidenceIds: overdue.map((f) => f.id),
        count: overdue.length,
        oldestDays,
      });
    }
  }

  signals.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || SIGNAL_ORDER[a.code] - SIGNAL_ORDER[b.code]);

  const themeCounts = new Map<string, number>();
  for (const e of evidence) {
    if ((e.kind === "checkin" || e.kind === "prayer") && inWindow(e.occurredAt)) {
      for (const [tag, n] of Object.entries(e.themes)) {
        themeCounts.set(tag, (themeCounts.get(tag) ?? 0) + n);
      }
    }
  }
  const themes = [...themeCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 5);

  const lowCheckins = windowCheckins.filter((c) => composite(c.answers) <= LOW_COMPOSITE).length;
  const suppressed = windowCheckins.length > 0 && recentCount < MIN_COHORT;
  const avgComposite = suppressed || !windowCheckins.length ? null : mean(windowCheckins.map((c) => composite(c.answers)));
  const openFollowUps = evidence.filter(
    (e) => e.kind === "follow_up" && (e.status === "open" || e.status === "contacted"),
  ).length;
  const overdueFollowUps = overdue.length;
  const prayers = evidence.filter((e): e is PrayerEvidence => e.kind === "prayer");
  const openPrayers = prayers.filter((p) => !p.aggregateOnly && p.status === "open").length;
  const sharedPrayers = prayers.filter((p) => p.shareWithPastor).length;
  const windowPrayers = prayers.filter((p) => inWindow(p.occurredAt));
  const watchPrayers = windowPrayers.filter((p) => prayerSeverityOf(p) === "watch").length;
  const concernPrayers = windowPrayers.filter((p) => prayerSeverityOf(p) === "concern").length;
  const crisisPrayers = windowPrayers.filter((p) => prayerSeverityOf(p) === "crisis").length;
  const attendanceSorted = [...attendance].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const latestAttendanceRate = attendanceSorted.length ? attendanceRate(attendanceSorted[0]) : null;
  const hubRecords = evidence.filter(
    (e) => e.kind === "care_note" || e.kind === "follow_up" || e.kind === "event" || e.kind === "attendance",
  ).length;
  const crisisFlags = evidence.filter(
    (e) =>
      (e.kind === "checkin" || e.kind === "prayer") &&
      (e.kind === "prayer" ? prayerSeverityOf(e) === "crisis" : e.crisis) &&
      within(e.occurredAt, nowMs, CRISIS_DAYS),
  ).length;

  const suggestions: SuggestionCode[] = [];
  const add = (s: SuggestionCode) => {
    if (!suggestions.includes(s)) suggestions.push(s);
  };
  for (const signal of signals) {
    switch (signal.code) {
      case "crisis":
        add("contact_today");
        break;
      case "support_request":
        add("support_leader");
        break;
      case "prayer_concern":
        add("member_contact");
        break;
      case "contact_request":
        add("member_contact");
        break;
      case "prayer_watch":
        break;
      case "low_trend":
        add("open_with_checkin");
        add("consider_session");
        break;
      case "leader_capacity":
        add("support_leader");
        break;
      case "attendance_drop":
        add("reach_absent");
        break;
      case "overdue_follow_ups":
        add("close_followups");
        break;
    }
  }
  if (!suggestions.length) add("steady");

  const severity = signals.reduce<Severity>((max, s) => (LEVEL_RANK[s.level] > LEVEL_RANK[max] ? s.level : max), "ok");
  const stats = {
    checkins: windowCheckins.length,
    lowCheckins,
    avgComposite,
    openFollowUps,
    overdueFollowUps,
    openPrayers,
    sharedPrayers,
    latestAttendanceRate,
    hubRecords,
    crisisFlags,
    watchPrayers,
    concernPrayers,
    crisisPrayers,
  };

  return {
    generatedAt: opts.now,
    windowDays,
    severity,
    signals,
    themes,
    suggestions,
    stats,
    suppressed,
    summary: buildCareSummary({ severity, signals, stats }),
  };
}

export function weeklyPulse(evidence: readonly AnalyzedEvidence[], opts: { now: string; weeks?: number }): PulseWeek[] {
  const nowMs = Date.parse(opts.now);
  const weeks = opts.weeks ?? 4;
  const buckets: PulseWeek[] = [];
  const checkins = evidence.filter((e): e is CheckinEvidence => e.kind === "checkin");
  for (let i = weeks - 1; i >= 0; i--) {
    const end = nowMs - i * 7 * DAY;
    const start = end - 7 * DAY;
    const rows = checkins.filter((c) => {
      const t = Date.parse(c.occurredAt);
      return t > start && t <= end;
    });
    const count = rows.length;
    buckets.push({
      start: new Date(start).toISOString(),
      count,
      avg: count >= MIN_COHORT ? mean(rows.map((c) => composite(c.answers))) : null,
    });
  }
  return buckets;
}
