import type {
  AttendanceEvidence,
  CareNoteEvidence,
  CheckinAuthor,
  CheckinEvidence,
  EventEvidence,
  FollowUpEvidence,
  FollowUpStatus,
  FollowUpStatusChange,
  PrayerEvidence,
  PulseAnswers,
  Rating,
  SupportRequestEvidence,
} from "../types";

export const NOW = "2026-12-18T12:00:00.000Z";
export const DAY = 86_400_000;

export function daysAgo(days: number): string {
  return new Date(Date.parse(NOW) - days * DAY).toISOString();
}

function base(id: string, days: number) {
  const occurredAt = daysAgo(days);
  return {
    id,
    dedupeKey: `test:${id}`,
    churchId: "church-demo",
    occurredAt,
    createdAt: occurredAt,
    source: { kind: "native" as const, channel: "checkin" as const },
  };
}

const r = (n: number) => n as Rating;

export function answers(walk = 4, prayer = 4, fellowship = 4, peace = 4, capacity?: number): PulseAnswers {
  return {
    walk: r(walk),
    prayer: r(prayer),
    fellowship: r(fellowship),
    peace: r(peace),
    ...(capacity != null ? { capacity: r(capacity) } : {}),
  };
}

export function checkin(
  id: string,
  days: number,
  opts: {
    groupId?: string;
    author?: CheckinAuthor;
    answers?: PulseAnswers;
    note?: string | null;
    themes?: Record<string, number>;
    wantsContact?: boolean;
    crisis?: boolean;
  } = {},
): CheckinEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "checkin" },
    kind: "checkin",
    groupId: opts.groupId ?? "group-demo",
    author: opts.author ?? { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
    answers: opts.answers ?? answers(),
    note: opts.note ?? null,
    themes: opts.themes ?? {},
    wantsContact: opts.wantsContact ?? false,
    crisis: opts.crisis ?? false,
  };
}

export function leaderCheckin(
  id: string,
  days: number,
  userId: string,
  opts: { answers?: PulseAnswers; shareWithPastor?: boolean; displayName?: string; groupId?: string } = {},
): CheckinEvidence {
  return checkin(id, days, {
    groupId: opts.groupId,
    author: {
      role: "leader",
      userId,
      displayName: opts.displayName ?? "Leader Demo",
      shareWithPastor: opts.shareWithPastor ?? false,
    },
    answers: opts.answers ?? answers(),
  });
}

export function prayer(
  id: string,
  days: number,
  opts: {
    groupId?: string;
    body?: string;
    visibility?: "group" | "leaders";
    shareWithPastor?: boolean;
    status?: "open" | "answered";
    crisis?: boolean;
    severity?: PrayerEvidence["severity"];
    author?: PrayerEvidence["author"];
    themes?: Record<string, number>;
    prayedCount?: number;
  } = {},
): PrayerEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "prayer" },
    kind: "prayer",
    groupId: opts.groupId ?? "group-demo",
    body: opts.body ?? "Please pray for my family.",
    themes: opts.themes ?? {},
    author: opts.author ?? { role: "member", displayName: null },
    visibility: opts.visibility ?? "group",
    shareWithPastor: opts.shareWithPastor ?? false,
    status: opts.status ?? "open",
    answeredAt: opts.status === "answered" ? daysAgo(days - 1) : null,
    prayedCount: opts.prayedCount ?? 0,
    crisis: opts.crisis ?? false,
    ...(opts.severity ? { severity: opts.severity } : {}),
  };
}

export function supportRequest(id: string, days: number, status: "open" | "resolved" = "open"): SupportRequestEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "support_request" },
    kind: "support_request",
    groupId: "group-demo",
    leaderId: "user-leader",
    leaderName: "Leader Demo",
    message: "I need support.",
    status,
    resolvedAt: status === "resolved" ? daysAgo(days - 1) : null,
  };
}

export function careNote(
  id: string,
  days: number,
  opts: { shareWithPastor?: boolean; subject?: string | null; body?: string; groupId?: string } = {},
): CareNoteEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "care_note" },
    kind: "care_note",
    groupId: opts.groupId ?? "group-demo",
    title: "Follow-up note",
    body: opts.body ?? "Called the member.",
    subject: opts.subject ?? null,
    authorId: "user-leader",
    authorName: "Leader Demo",
    shareWithPastor: opts.shareWithPastor ?? false,
  };
}

export function followUp(
  id: string,
  days: number,
  opts: {
    status?: FollowUpStatus;
    dueDaysAgo?: number;
    shareWithPastor?: boolean;
    groupId?: string;
    contactedAt?: string | null;
    statusHistory?: FollowUpStatusChange[];
  } = {},
): FollowUpEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "follow_up" },
    kind: "follow_up",
    groupId: opts.groupId ?? "group-demo",
    title: "Check in with Ben",
    subject: "Ben",
    dueAt: daysAgo(opts.dueDaysAgo ?? 1),
    status: opts.status ?? "open",
    contactedAt: opts.contactedAt ?? null,
    completedAt: opts.status === "done" ? daysAgo(0) : null,
    shareWithPastor: opts.shareWithPastor ?? false,
    statusHistory: opts.statusHistory ?? [],
  };
}

export function attendance(
  id: string,
  days: number,
  opts: { attended?: number; invited?: number | null; eventKind?: AttendanceEvidence["eventKind"]; groupId?: string | null } = {},
): AttendanceEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "attendance" },
    kind: "attendance",
    groupId: opts.groupId === undefined ? "group-demo" : opts.groupId,
    eventKind: opts.eventKind ?? "service",
    eventName: "Sunday Service",
    attended: opts.attended ?? 10,
    invited: opts.invited === undefined ? 20 : opts.invited,
  };
}

export function event(id: string, days: number, groupId: string | null = "group-demo"): EventEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "event" },
    kind: "event",
    groupId,
    title: "Sunday service",
    eventKind: "service",
    location: "Main hall",
  };
}
