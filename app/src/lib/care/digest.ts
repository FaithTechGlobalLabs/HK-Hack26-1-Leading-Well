import { visibleTimeline, type CareViewer } from "./privacy";
import { weekRange } from "../pilot/scorecard";
import type { CareAnalysis, Evidence, FollowUpStatus, Signal } from "./types";

type FollowUpItemStatus = Extract<FollowUpStatus, "open" | "contacted">;
type FollowUpEvidence = Extract<Evidence, { kind: "follow_up" }>;
type SupportRequestEvidence = Extract<Evidence, { kind: "support_request" }>;

interface ProjectedFollowUp {
  evidence: FollowUpEvidence & { status: FollowUpItemStatus };
  displayName: string | null;
  body: string | null;
  redacted: boolean;
}

interface ProjectedSupportRequest {
  evidence: SupportRequestEvidence & { status: "open" };
  displayName: string | null;
  body: string | null;
  redacted: boolean;
}

export type WeeklyDigestItem =
  | { kind: "follow_up"; id: string; title: string; status: FollowUpItemStatus; dueAt: string }
  | { kind: "support_request"; id: string; body: string | null; occurredAt: string }
  | { kind: "signal"; code: Signal["code"]; level: Signal["level"] };

export interface WeeklyDigest {
  weekStart: string;
  weekEnd: string;
  items: WeeklyDigestItem[];
}

export function buildWeeklyDigest(input: {
  viewer: CareViewer;
  evidence: readonly Evidence[];
  analysis: Pick<CareAnalysis, "signals">;
  now: string;
}): WeeklyDigest {
  const { weekStart, weekEnd } = weekRange(input.now);
  const nowMs = Date.parse(input.now);
  const weekEndMs = Date.parse(weekEnd);
  const projected = visibleTimeline(input.viewer, input.evidence);

  const followUps = projected
    .filter((p): p is ProjectedFollowUp => {
      const e = p.evidence;
      return (
        e.kind === "follow_up" &&
        (e.status === "open" || e.status === "contacted") &&
        !Number.isNaN(Date.parse(e.dueAt)) &&
        Date.parse(e.dueAt) <= weekEndMs
      );
    })
    .sort(
      (a, b) =>
        Date.parse(a.evidence.dueAt) - Date.parse(b.evidence.dueAt) ||
        a.evidence.title.localeCompare(b.evidence.title) ||
        a.evidence.id.localeCompare(b.evidence.id),
    );

  const supportRequests = projected
    .filter((p): p is ProjectedSupportRequest => {
      const e = p.evidence;
      return e.kind === "support_request" && e.status === "open";
    })
    .sort(
      (a, b) =>
        a.evidence.occurredAt.localeCompare(b.evidence.occurredAt) ||
        a.evidence.id.localeCompare(b.evidence.id),
    );

  const hasOverdueItem = followUps.some((p) => Date.parse(p.evidence.dueAt) < nowMs);
  const seen = new Set<Signal["code"]>();
  const signals = input.analysis.signals.filter((s) => {
    if (s.code === "overdue_follow_ups" && hasOverdueItem) return false;
    if (seen.has(s.code)) return false;
    seen.add(s.code);
    return true;
  });

  return {
    weekStart,
    weekEnd,
    items: [
      ...followUps.map(
        (p): WeeklyDigestItem => ({
          kind: "follow_up",
          id: p.evidence.id,
          title: p.evidence.title,
          status: p.evidence.status,
          dueAt: p.evidence.dueAt,
        }),
      ),
      ...supportRequests.map(
        (p): WeeklyDigestItem => ({
          kind: "support_request",
          id: p.evidence.id,
          body: p.body?.trim() || null,
          occurredAt: p.evidence.occurredAt,
        }),
      ),
      ...signals.map((s): WeeklyDigestItem => ({ kind: "signal", code: s.code, level: s.level })),
    ],
  };
}
