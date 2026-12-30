import { weekRange } from "../pilot/scorecard";
import { SIGNAL_ORDER } from "./engine";
import type { ProjectedEvidence } from "./privacy";
import type { CareAnalysis, Signal } from "./types";

export type WeeklyDigestItem =
  | { kind: "follow_up"; id: string; title: string; status: "open" | "contacted"; dueAt: string; outreachConfirmedAt: string | null }
  | { kind: "support_request"; id: string; body: string; occurredAt: string }
  | { kind: "signal"; code: Signal["code"]; level: Signal["level"] };

export interface WeeklyDigest {
  weekStart: string;
  weekEnd: string;
  items: WeeklyDigestItem[];
}

const LEVEL_RANK: Record<Signal["level"], number> = {
  crisis: 3,
  concern: 2,
  watch: 1,
};

export function buildWeeklyDigest(
  groupId: string,
  projected: readonly ProjectedEvidence[],
  analysis: CareAnalysis,
  now: string,
): WeeklyDigest {
  const { weekStart, weekEnd } = weekRange(now);
  const nowMs = Date.parse(now);
  const weekEndMs = Date.parse(weekEnd);
  const followUps: Extract<WeeklyDigestItem, { kind: "follow_up" }>[] = [];
  const supportRequests: Extract<WeeklyDigestItem, { kind: "support_request" }>[] = [];

  for (const entry of projected) {
    const evidence = entry.evidence;
    if (evidence.groupId !== groupId) continue;

    if (evidence.kind === "follow_up") {
      if (evidence.status !== "open" && evidence.status !== "contacted") continue;
      const dueMs = Date.parse(evidence.dueAt);
      if (Number.isNaN(dueMs) || dueMs > weekEndMs) continue;
      followUps.push({
        kind: "follow_up",
        id: evidence.id,
        title: evidence.title,
        status: evidence.status,
        dueAt: evidence.dueAt,
        outreachConfirmedAt: evidence.outreachConfirmedAt ?? null,
      });
    } else if (evidence.kind === "support_request") {
      if (evidence.status !== "open") continue;
      supportRequests.push({
        kind: "support_request",
        id: evidence.id,
        body: entry.body?.trim() ?? "",
        occurredAt: evidence.occurredAt,
      });
    }
  }

  followUps.sort(
    (a, b) =>
      Date.parse(a.dueAt) - Date.parse(b.dueAt) ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id),
  );
  supportRequests.sort(
    (a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.id.localeCompare(b.id),
  );

  const hasListedOverdue = followUps.some((item) => Date.parse(item.dueAt) < nowMs);
  const seen = new Set<Signal["code"]>();
  const signals: Signal[] = [];
  for (const signal of analysis.signals) {
    if (seen.has(signal.code)) continue;
    seen.add(signal.code);
    if (signal.code === "overdue_follow_ups" && hasListedOverdue) continue;
    signals.push(signal);
  }
  signals.sort(
    (a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || SIGNAL_ORDER[a.code] - SIGNAL_ORDER[b.code],
  );

  return {
    weekStart,
    weekEnd,
    items: [
      ...followUps,
      ...supportRequests,
      ...signals.map((signal): WeeklyDigestItem => ({ kind: "signal", code: signal.code, level: signal.level })),
    ],
  };
}

export interface WeeklyDigestTextGroup {
  groupId: string;
  groupName: string;
  digest: WeeklyDigest;
}

export interface WeeklyDigestTextLabels {
  summaryTitle: string;
  range: (start: string, end: string) => string;
  empty: string;
  due: (date: string) => string;
  status: Record<"open" | "contacted", string>;
  categories: { follow_up: string; support_request: string };
  signal: (code: Signal["code"]) => string;
}

function formatDigestItem(
  item: WeeklyDigestItem,
  groupId: string,
  formatDate: (iso: string) => string,
  labels: WeeklyDigestTextLabels,
  formatGroupLink: (groupId: string) => string,
): string {
  const link = formatGroupLink(groupId);
  if (item.kind === "follow_up") {
    return `${labels.categories.follow_up} (${labels.status[item.status]}, ${labels.due(formatDate(item.dueAt))}): ${link}`;
  }
  if (item.kind === "support_request") {
    return `${labels.categories.support_request} (${formatDate(item.occurredAt)}): ${link}`;
  }
  return labels.signal(item.code);
}

export function formatWeeklyDigestText(
  groups: readonly WeeklyDigestTextGroup[],
  formatDate: (iso: string) => string,
  labels: WeeklyDigestTextLabels,
  formatGroupLink: (groupId: string) => string,
): string {
  if (groups.length === 0) return "";
  const first = groups[0].digest;
  const lines = [
    labels.summaryTitle,
    labels.range(
      formatDate(first.weekStart),
      formatDate(new Date(Date.parse(first.weekEnd) - 1).toISOString()),
    ),
  ];
  for (const { groupId, groupName, digest } of groups) {
    lines.push("", groupName);
    if (digest.items.length === 0) {
      lines.push(labels.empty);
      continue;
    }
    for (const item of digest.items) {
      lines.push(`- ${formatDigestItem(item, groupId, formatDate, labels, formatGroupLink)}`);
    }
  }
  return lines.join("\n");
}
