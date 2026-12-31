import type { CareAnalysis, FollowUpStatus, Severity, Signal } from "./types";

const DAY = 86_400_000;
const SEVERITY_RANK: Record<Severity, number> = { crisis: 3, concern: 2, watch: 1, ok: 0 };

export type QueueReason =
  | { kind: "signal"; code: Signal["code"] }
  | { kind: "steady" }
  | { kind: "overdue_follow_up" }
  | { kind: "open_follow_up" }
  | { kind: "contacted_follow_up" };

export interface TriageFollowUp {
  id: string;
  title: string;
  status: FollowUpStatus;
  dueAt: string;
}

export interface TriageGroupInput {
  groupId: string;
  groupName: string;
  analysis: CareAnalysis;
  openSupportRequests: number;
  followUps: readonly TriageFollowUp[];
}

export type AttentionQueueItem =
  | {
      kind: "group";
      id: string;
      groupId: string;
      groupName: string;
      severity: Severity;
      reason: QueueReason;
    }
  | {
      kind: "follow_up";
      id: string;
      groupId: string;
      groupName: string;
      severity: Severity;
      title: string;
      status: "open" | "contacted";
      dueAt: string;
      overdue: boolean;
      reason: QueueReason;
    };

type ActiveFollowUp = TriageFollowUp & { status: "open" | "contacted" };

function isActiveFollowUp(followUp: TriageFollowUp): followUp is ActiveFollowUp {
  return followUp.status === "open" || followUp.status === "contacted";
}

function dueMs(dueAt: string): number | null {
  const parsed = Date.parse(dueAt);
  return Number.isNaN(parsed) ? null : parsed;
}

function compareFollowUps(a: ActiveFollowUp, b: ActiveFollowUp, nowMs: number): number {
  const aOverdue = (dueMs(a.dueAt) ?? Infinity) < nowMs ? 0 : 1;
  const bOverdue = (dueMs(b.dueAt) ?? Infinity) < nowMs ? 0 : 1;
  if (aOverdue !== bOverdue) return aOverdue - bOverdue;

  const aDue = dueMs(a.dueAt);
  const bDue = dueMs(b.dueAt);
  if (aDue !== bDue) {
    if (aDue === null) return 1;
    if (bDue === null) return -1;
    return aDue - bDue;
  }

  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

function queueSignals(analysis: CareAnalysis): Signal[] {
  return analysis.signals.filter((s) => s.code !== "prayer_concern");
}

function queueSeverity(signals: readonly Signal[]): Severity {
  let best: Severity = "ok";
  for (const s of signals) {
    if (SEVERITY_RANK[s.level] > SEVERITY_RANK[best]) best = s.level;
  }
  return best;
}

export function buildAttentionQueue(
  groups: readonly TriageGroupInput[],
  now: string,
): AttentionQueueItem[] {
  const nowMs = Date.parse(now);
  const ranked = groups.map((group) => {
    const signals = queueSignals(group.analysis);
    const severity = queueSeverity(signals);
    const activeFollowUps = group.followUps.filter(isActiveFollowUp);
    let oldestOverdueDays = 0;
    for (const followUp of activeFollowUps) {
      const ms = dueMs(followUp.dueAt);
      if (ms === null || ms >= nowMs) continue;
      const days = Math.floor((nowMs - ms) / DAY);
      if (days > oldestOverdueDays) oldestOverdueDays = days;
    }
    return { group, signals, severity, activeFollowUps, oldestOverdueDays };
  });

  ranked.sort((a, b) => {
    const severity = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (severity) return severity;

    const crisisFlags = b.group.analysis.stats.crisisFlags - a.group.analysis.stats.crisisFlags;
    if (crisisFlags) return crisisFlags;

    const support = b.group.openSupportRequests - a.group.openSupportRequests;
    if (support) return support;

    const overdue = b.group.analysis.stats.overdueFollowUps - a.group.analysis.stats.overdueFollowUps;
    if (overdue) return overdue;

    if (a.oldestOverdueDays !== b.oldestOverdueDays) return b.oldestOverdueDays - a.oldestOverdueDays;

    return a.group.groupName.localeCompare(b.group.groupName) || a.group.groupId.localeCompare(b.group.groupId);
  });

  return ranked.flatMap(({ group, signals, severity, activeFollowUps }) => {
    const topSignal = signals[0];
    const groupItem: AttentionQueueItem = {
      kind: "group",
      id: `group:${group.groupId}`,
      groupId: group.groupId,
      groupName: group.groupName,
      severity,
      reason: topSignal ? { kind: "signal", code: topSignal.code } : { kind: "steady" },
    };

    const followUpItems = [...activeFollowUps]
      .sort((a, b) => compareFollowUps(a, b, nowMs))
      .map((followUp): AttentionQueueItem => {
        const ms = dueMs(followUp.dueAt);
        const overdue = ms !== null && ms < nowMs;
        return {
          kind: "follow_up",
          id: followUp.id,
          groupId: group.groupId,
          groupName: group.groupName,
          severity,
          title: followUp.title,
          status: followUp.status,
          dueAt: followUp.dueAt,
          overdue,
          reason: overdue
            ? { kind: "overdue_follow_up" }
            : { kind: followUp.status === "contacted" ? "contacted_follow_up" : "open_follow_up" },
        };
      });

    return [groupItem, ...followUpItems];
  });
}
