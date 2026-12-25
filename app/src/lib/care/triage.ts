import type { CareAnalysis, CareStats, FollowUpStatus, Severity } from "./types";

export type TriageFollowUpStatus = Extract<FollowUpStatus, "open" | "contacted">;

export type TriageReasonCode =
  | "crisis_flags"
  | "open_support"
  | "overdue_followups"
  | "low_trend"
  | "attendance_drop"
  | "contact_request"
  | "leader_capacity"
  | "steady"
  | "follow_up_overdue"
  | "follow_up_due_today"
  | "follow_up_due_soon"
  | "follow_up_contacted"
  | "follow_up_open"
  | "leader_support_requested";

export interface TriageReason {
  code: TriageReasonCode;
  params: Record<string, number | string>;
}

export interface TriageFollowUpInput {
  id: string;
  title: string;
  status: FollowUpStatus;
  dueAt: string;
}

export interface TriageSupportRequestInput {
  id: string;
  leaderName: string;
  occurredAt: string;
  status?: "open" | "resolved";
}

export interface TriageGroupInput {
  group: { id: string; name: string };
  analysis: Pick<CareAnalysis, "severity" | "stats" | "signals">;
  followUps: readonly TriageFollowUpInput[];
  leaderSupportRequests: readonly TriageSupportRequestInput[];
}

export type TriageGroupStats = Pick<CareStats, "crisisFlags" | "overdueFollowUps"> & {
  openSupportRequests: number;
};

interface TriageItemBase {
  id: string;
  groupId: string;
  groupName: string;
  severity: Severity;
  reasonCode: TriageReasonCode;
  reasonParams: Record<string, number | string>;
}

export type TriageItem =
  | (TriageItemBase & { kind: "group"; stats: TriageGroupStats })
  | (TriageItemBase & {
      kind: "follow_up";
      followUp: { id: string; title: string; status: TriageFollowUpStatus; dueAt: string };
    })
  | (TriageItemBase & {
      kind: "leader_support";
      supportRequest: { id: string; leaderName: string; occurredAt: string };
    });

const SEVERITY_RANK: Record<Severity, number> = { ok: 0, watch: 1, concern: 2, crisis: 3 };
const DAY_MS = 86_400_000;
const HK_OFFSET_MS = 8 * 3_600_000;

function hkDay(ms: number): number {
  return Math.floor((ms + HK_OFFSET_MS) / DAY_MS);
}

function isFollowUpStatus(status: FollowUpStatus): status is TriageFollowUpStatus {
  return status === "open" || status === "contacted";
}

function isOverdue(dueAt: string, nowMs: number): boolean {
  const dueMs = Date.parse(dueAt);
  return !Number.isNaN(dueMs) && dueMs < nowMs;
}

function overdueDays(dueAt: string, nowMs: number): number {
  const dueMs = Date.parse(dueAt);
  if (Number.isNaN(dueMs) || dueMs >= nowMs) return 0;
  return Math.max(1, hkDay(nowMs) - hkDay(dueMs));
}

function dueTimestamp(dueAt: string): number {
  const dueMs = Date.parse(dueAt);
  return Number.isNaN(dueMs) ? Number.POSITIVE_INFINITY : dueMs;
}

type SelectedFollowUp = TriageFollowUpInput & { status: TriageFollowUpStatus };

interface GroupView {
  input: TriageGroupInput;
  followUps: SelectedFollowUp[];
  supportRequests: TriageSupportRequestInput[];
  overdueFollowUps: SelectedFollowUp[];
  oldestOverdueDays: number;
  crisisFlagCount: number;
}

function toGroupView(input: TriageGroupInput, nowMs: number): GroupView {
  const followUps = input.followUps.filter(
    (f): f is SelectedFollowUp => isFollowUpStatus(f.status),
  );
  const supportRequests = input.leaderSupportRequests.filter((s) => s.status !== "resolved");
  const overdueFollowUps = followUps.filter((f) => isOverdue(f.dueAt, nowMs));
  const oldestOverdueDays = overdueFollowUps.reduce(
    (oldest, f) => Math.max(oldest, overdueDays(f.dueAt, nowMs)),
    0,
  );
  const crisisSignal = input.analysis.signals.find((s) => s.code === "crisis");
  const crisisFlagCount =
    input.analysis.stats.crisisFlags || crisisSignal?.evidenceIds.length || 0;
  return { input, followUps, supportRequests, overdueFollowUps, oldestOverdueDays, crisisFlagCount };
}

function groupReason(view: GroupView): TriageReason {
  const { analysis } = view.input;
  const { supportRequests, overdueFollowUps } = view;
  const crisisSignal = analysis.signals.find((s) => s.code === "crisis");
  const crisisCount = analysis.stats.crisisFlags || crisisSignal?.evidenceIds.length || 0;
  if (crisisCount > 0) return { code: "crisis_flags", params: { count: crisisCount } };

  if (supportRequests.length > 0) {
    return { code: "open_support", params: { count: supportRequests.length } };
  }

  const overdueSignal = analysis.signals.find((s) => s.code === "overdue_follow_ups");
  const overdueCount = overdueFollowUps.length || overdueSignal?.count || 0;
  if (overdueCount > 0) {
    return {
      code: "overdue_followups",
      params: {
        count: overdueCount,
        oldestDays: overdueFollowUps.length ? view.oldestOverdueDays : (overdueSignal?.oldestDays ?? 0),
      },
    };
  }

  const lowTrend = analysis.signals.find((s) => s.code === "low_trend");
  if (lowTrend) {
    return {
      code: "low_trend",
      params: { average: lowTrend.recentAvg.toFixed(1), count: lowTrend.recentCount },
    };
  }

  const attendanceDrop = analysis.signals.find((s) => s.code === "attendance_drop");
  if (attendanceDrop) {
    return {
      code: "attendance_drop",
      params: { percent: Math.round(attendanceDrop.dropPct * 100) },
    };
  }

  const contactRequest = analysis.signals.find((s) => s.code === "contact_request");
  if (contactRequest) {
    return { code: "contact_request", params: { count: contactRequest.evidenceIds.length } };
  }

  const leaderCapacity = analysis.signals.find((s) => s.code === "leader_capacity");
  if (leaderCapacity) {
    return { code: "leader_capacity", params: { count: leaderCapacity.count } };
  }

  return { code: "steady", params: {} };
}

function followUpReason(followUp: SelectedFollowUp, nowMs: number): TriageReason {
  if (followUp.status === "contacted") return { code: "follow_up_contacted", params: {} };
  const dueMs = Date.parse(followUp.dueAt);
  if (Number.isNaN(dueMs)) return { code: "follow_up_open", params: {} };
  if (dueMs < nowMs) {
    return { code: "follow_up_overdue", params: { days: overdueDays(followUp.dueAt, nowMs) } };
  }
  const daysUntil = hkDay(dueMs) - hkDay(nowMs);
  if (daysUntil <= 0) return { code: "follow_up_due_today", params: {} };
  return { code: "follow_up_due_soon", params: { days: daysUntil } };
}

function compareGroups(a: GroupView, b: GroupView): number {
  return (
    SEVERITY_RANK[b.input.analysis.severity] - SEVERITY_RANK[a.input.analysis.severity] ||
    b.crisisFlagCount - a.crisisFlagCount ||
    b.supportRequests.length - a.supportRequests.length ||
    b.overdueFollowUps.length - a.overdueFollowUps.length ||
    b.oldestOverdueDays - a.oldestOverdueDays ||
    a.input.group.name.localeCompare(b.input.group.name) ||
    a.input.group.id.localeCompare(b.input.group.id)
  );
}

function compareSupportRequests(a: TriageSupportRequestInput, b: TriageSupportRequestInput): number {
  return a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id);
}

function compareFollowUps(a: SelectedFollowUp, b: SelectedFollowUp): number {
  const dueA = dueTimestamp(a.dueAt);
  const dueB = dueTimestamp(b.dueAt);
  if (dueA !== dueB) return dueA - dueB;
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

export function buildAttentionQueue(input: {
  groups: readonly TriageGroupInput[];
  now: string;
}): TriageItem[] {
  const nowMs = Date.parse(input.now);
  const views = input.groups
    .map((group) => toGroupView(group, nowMs))
    .sort(compareGroups);

  const items: TriageItem[] = [];
  for (const view of views) {
    const { group } = view.input;
    const severity = view.input.analysis.severity;
    const groupReasonValue = groupReason(view);

    items.push({
      kind: "group",
      id: `group:${group.id}`,
      groupId: group.id,
      groupName: group.name,
      severity,
      reasonCode: groupReasonValue.code,
      reasonParams: groupReasonValue.params,
      stats: {
        crisisFlags: view.input.analysis.stats.crisisFlags,
        overdueFollowUps: view.input.analysis.stats.overdueFollowUps,
        openSupportRequests: view.supportRequests.length,
      },
    });

    for (const support of [...view.supportRequests].sort(compareSupportRequests)) {
      items.push({
        kind: "leader_support",
        id: `leader_support:${support.id}`,
        groupId: group.id,
        groupName: group.name,
        severity,
        reasonCode: "leader_support_requested",
        reasonParams: {},
        supportRequest: {
          id: support.id,
          leaderName: support.leaderName,
          occurredAt: support.occurredAt,
        },
      });
    }

    for (const followUp of [...view.followUps].sort(compareFollowUps)) {
      const reason = followUpReason(followUp, nowMs);
      items.push({
        kind: "follow_up",
        id: `follow_up:${followUp.id}`,
        groupId: group.id,
        groupName: group.name,
        severity,
        reasonCode: reason.code,
        reasonParams: reason.params,
        followUp: {
          id: followUp.id,
          title: followUp.title,
          status: followUp.status,
          dueAt: followUp.dueAt,
        },
      });
    }
  }
  return items;
}
