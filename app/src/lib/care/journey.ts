import { weekRange } from "../pilot/scorecard";
import { composite, MIN_COHORT } from "./engine";
import type { ProjectedEvidence } from "./privacy";
import type { ReactionEvent } from "./repo";
import { prayerSeverityOf, type AnalyzedEvidence, type CheckinEvidence, type PrayerEvidence } from "./types";

export const JOURNEY_WEEKS = 12;
const DAY_MS = 86_400_000;

export interface JourneyWeek {
  weekStart: string;
  weekEnd: string;
  checkins: number;
  avgComposite: number | null;
  prayersPosted: number;
  prayersAnswered: number;
  prayerReactions: number;
  watchPrayers: number;
  concernPrayers: number;
  crisisPrayers: number;
}

export interface JourneyMilestone {
  id: string;
  displayName: string | null;
  body: string;
  answeredAt: string;
}

export interface GroupJourney {
  weeks: JourneyWeek[];
  milestones: JourneyMilestone[];
  hasActivity: boolean;
}

export interface GroupJourneyInput {
  groupId: string;
  /** Projected evidence for this group; may include contentless aggregate-only prayer placeholders. */
  projected: readonly ProjectedEvidence[];
  reactions: readonly ReactionEvent[];
  now: string;
  weeks?: number;
}

function inBucket(iso: string | null | undefined, weekStart: string, weekEnd: string): boolean {
  if (!iso) return false;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return false;
  return t >= Date.parse(weekStart) && t < Date.parse(weekEnd);
}

/**
 * Deterministic 12-week group journey aligned to Hong Kong Monday 00:00 boundaries.
 * No member identity, composite spiritual score, ranking or AI judgment.
 */
export function buildGroupJourney(input: GroupJourneyInput): GroupJourney {
  const count = input.weeks ?? JOURNEY_WEEKS;
  const currentWeekStart = weekRange(input.now).weekStart;
  const ranges: { weekStart: string; weekEnd: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const anchor = new Date(Date.parse(currentWeekStart) - i * 7 * DAY_MS).toISOString();
    ranges.push(weekRange(anchor));
  }

  const groupRows = input.projected.filter((p) => p.evidence.groupId === input.groupId);
  const rows: AnalyzedEvidence[] = groupRows.map((p) => p.evidence);
  const checkins = rows.filter((e): e is CheckinEvidence => e.kind === "checkin");
  const prayers = rows.filter((e): e is PrayerEvidence => e.kind === "prayer");
  const groupReactions = input.reactions.filter((r) => r.groupId === input.groupId);

  const weeks: JourneyWeek[] = ranges.map(({ weekStart, weekEnd }) => {
    const weekCheckins = checkins.filter((c) => inBucket(c.occurredAt, weekStart, weekEnd));
    const weekPrayers = prayers.filter((p) => inBucket(p.occurredAt, weekStart, weekEnd));
    const answered = prayers.filter((p) => p.status === "answered" && inBucket(p.answeredAt, weekStart, weekEnd));
    const reactions = groupReactions.filter((r) => inBucket(r.occurredAt, weekStart, weekEnd));
    const avgComposite =
      weekCheckins.length >= MIN_COHORT
        ? weekCheckins.reduce((sum, c) => sum + composite(c.answers), 0) / weekCheckins.length
        : null;
    return {
      weekStart,
      weekEnd,
      checkins: weekCheckins.length,
      avgComposite,
      prayersPosted: weekPrayers.length,
      prayersAnswered: answered.length,
      prayerReactions: reactions.length,
      watchPrayers: weekPrayers.filter((p) => prayerSeverityOf(p) === "watch").length,
      concernPrayers: weekPrayers.filter((p) => prayerSeverityOf(p) === "concern").length,
      crisisPrayers: weekPrayers.filter((p) => prayerSeverityOf(p) === "crisis").length,
    };
  });

  const firstStart = ranges[0]?.weekStart ?? currentWeekStart;
  const lastEnd = ranges[ranges.length - 1]?.weekEnd ?? currentWeekStart;
  const milestones: JourneyMilestone[] = groupRows
    .filter((p) => {
      const e = p.evidence;
      return (
        e.kind === "prayer" &&
        !p.redacted &&
        !e.aggregateOnly &&
        e.status === "answered" &&
        e.answeredAt != null &&
        Date.parse(e.answeredAt) >= Date.parse(firstStart) &&
        Date.parse(e.answeredAt) < Date.parse(lastEnd)
      );
    })
    .map((p) => {
      const e = p.evidence as PrayerEvidence;
      return {
        id: e.id,
        displayName: p.displayName,
        body: p.body ?? "",
        answeredAt: e.answeredAt as string,
      };
    })
    .sort(
      (a, b) =>
        b.answeredAt.localeCompare(a.answeredAt) ||
        (a.displayName ?? "").localeCompare(b.displayName ?? "") ||
        a.id.localeCompare(b.id),
    );

  const hasActivity =
    milestones.length > 0 ||
    weeks.some(
      (w) =>
        w.checkins > 0 ||
        w.prayersPosted > 0 ||
        w.prayersAnswered > 0 ||
        w.prayerReactions > 0,
    );

  return { weeks, milestones, hasActivity };
}
