import { weekRange } from "../pilot/scorecard";
import { composite, MIN_COHORT } from "./engine";
import type { ProjectedEvidence } from "./privacy";
import type { CheckinEvidence, PrayerEvidence } from "./types";

export const JOURNEY_WEEKS = 12;
const DAY_MS = 86_400_000;

export interface JourneyWeek {
  weekStart: string;
  weekEnd: string;
  checkins: number;
  avgComposite: number | null;
  prayersPosted: number;
  prayersAnswered: number;
}

export interface JourneyMilestone {
  id: string;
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
  /** Already-projected evidence for this group (never raw unprojected rows). */
  projected: readonly ProjectedEvidence[];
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
 * Weekly pulse average, check-in count, posted and answered prayer counts only:
 * no reaction/seen counters, member identity, ranking or AI judgment.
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
  const checkins = groupRows.map((p) => p.evidence).filter((e): e is CheckinEvidence => e.kind === "checkin");
  const prayers = groupRows.map((p) => p.evidence).filter((e): e is PrayerEvidence => e.kind === "prayer");

  const weeks: JourneyWeek[] = ranges.map(({ weekStart, weekEnd }) => {
    const weekCheckins = checkins.filter((c) => inBucket(c.occurredAt, weekStart, weekEnd));
    const weekPrayers = prayers.filter((p) => inBucket(p.occurredAt, weekStart, weekEnd));
    const answered = prayers.filter((p) => p.status === "answered" && inBucket(p.answeredAt, weekStart, weekEnd));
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
        body: p.body ?? "",
        answeredAt: e.answeredAt as string,
      };
    })
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt) || a.id.localeCompare(b.id));

  const hasActivity =
    milestones.length > 0 ||
    weeks.some((w) => w.checkins > 0 || w.prayersPosted > 0 || w.prayersAnswered > 0);

  return { weeks, milestones, hasActivity };
}
