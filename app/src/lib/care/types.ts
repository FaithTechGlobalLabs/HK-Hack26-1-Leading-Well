import type { Locale } from "../data/types";

export type Rating = 1 | 2 | 3 | 4 | 5;
export type CareLocale = Locale;
export type PulseDimension = "walk" | "prayer" | "fellowship" | "peace" | "capacity";
export type PulseAnswers = { walk: Rating; prayer: Rating; fellowship: Rating; peace: Rating; capacity?: Rating };
export type EventKind = "service" | "workshop" | "class" | "group_meeting" | "care_event";
export const FOLLOW_UP_STATUSES = ["open", "contacted", "done"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];
export type LocalizedText = { en: string; zh: string };

export type ImportConnectorId = "care_notes" | "events" | "attendance" | "follow_ups" | "teaching_resources";
export type PlannedConnectorId = "google_sheets" | "whatsapp" | "church_management";

export type EvidenceSource =
  | { kind: "native"; channel: "checkin" | "prayer" | "care_note" | "support_request" | "follow_up" | "event" | "attendance" }
  | {
      kind: "import";
      connectorId: ImportConnectorId;
      externalId: string | null;
      batchId: string;
      importedBy: string;
      importedAt: string;
    };

interface EvidenceBase {
  id: string;
  dedupeKey: string;
  churchId: string;
  occurredAt: string;
  createdAt: string;
  source: EvidenceSource;
  consentVersion?: string | null;
}

interface GroupScoped {
  groupId: string;
}

export type CheckinAuthor =
  | { role: "member"; displayName: string | null; shareWithLeader: boolean; shareWithPastor: boolean }
  | { role: "leader"; userId: string; displayName: string; shareWithPastor: boolean };

export interface CheckinEvidence extends EvidenceBase, GroupScoped {
  kind: "checkin";
  author: CheckinAuthor;
  answers: PulseAnswers;
  note: string | null;
  themes: Record<string, number>;
  wantsContact: boolean;
  crisis: boolean;
  outreachConfirmedAt?: string | null;
}

export type PrayerAuthor =
  | { role: "member"; displayName: string | null }
  | { role: "leader"; userId: string; displayName: string };

export type PrayerSeverity = "watch" | "concern" | "crisis";
export type PrayerSeverityOrNone = PrayerSeverity | "none";

export interface PrayerEvidence extends EvidenceBase, GroupScoped {
  kind: "prayer";
  body: string;
  themes: Record<string, number>;
  author: PrayerAuthor;
  visibility: "group" | "leaders";
  shareWithPastor: boolean;
  status: "open" | "answered";
  answeredAt: string | null;
  prayedCount: number;
  crisis: boolean;
  severity?: PrayerSeverity;
  /** Set only on contentless projection placeholders used for analysis and journey counts. */
  aggregateOnly?: boolean;
}

/** Legacy prayers without a stored tier fall back to the crisis flag, otherwise none. */
export function prayerSeverityOf(e: Pick<PrayerEvidence, "severity" | "crisis">): PrayerSeverityOrNone {
  if (e.crisis || e.severity === "crisis") return "crisis";
  if (e.severity === "concern") return "concern";
  if (e.severity === "watch") return "watch";
  return "none";
}

export interface CareNoteEvidence extends EvidenceBase, GroupScoped {
  kind: "care_note";
  title: string;
  body: string;
  subject: string | null;
  authorId: string;
  authorName: string | null;
  shareWithPastor: boolean;
}

export interface SupportRequestEvidence extends EvidenceBase, GroupScoped {
  kind: "support_request";
  leaderId: string;
  leaderName: string;
  message: string | null;
  status: "open" | "resolved";
  resolvedAt: string | null;
}

export interface EventEvidence extends EvidenceBase {
  kind: "event";
  groupId: string | null;
  title: string;
  eventKind: EventKind;
  location: string | null;
}

export interface AttendanceEvidence extends EvidenceBase {
  kind: "attendance";
  groupId: string | null;
  eventKind: EventKind;
  eventName: string;
  attended: number;
  invited: number | null;
}

export interface FollowUpEvidence extends EvidenceBase, GroupScoped {
  kind: "follow_up";
  title: string;
  subject: string | null;
  dueAt: string;
  status: FollowUpStatus;
  contactedAt: string | null;
  completedAt: string | null;
  shareWithPastor: boolean;
  statusHistory: FollowUpStatusChange[];
  outreachConfirmedAt?: string | null;
}

export interface FollowUpStatusChange {
  status: FollowUpStatus;
  byId: string;
  byName: string | null;
  byRole?: "leader" | "pastor";
  at: string;
}

export type Evidence =
  | CheckinEvidence
  | PrayerEvidence
  | CareNoteEvidence
  | SupportRequestEvidence
  | EventEvidence
  | AttendanceEvidence
  | FollowUpEvidence;

/** Evidence accepted by analysis and journey builders; may include aggregate-only prayer placeholders. */
export type AnalyzedEvidence = Evidence;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewEvidence = DistributiveOmit<Evidence, "id" | "createdAt">;

export interface CareLink {
  token: string;
  groupId: string;
  churchId: string;
  active: boolean;
  groupName?: string;
  groupLocale?: "en" | "zh-Hant";
}

export interface ConnectorRun {
  id: string;
  churchId: string;
  connectorId: ImportConnectorId;
  importedBy: string;
  importedAt: string;
  inserted: number;
  skipped: number;
  errors: number;
}

export type Severity = "ok" | "watch" | "concern" | "crisis";
export type SignalLevel = Exclude<Severity, "ok">;

export type Signal =
  | { code: "crisis"; level: "crisis"; evidenceIds: string[] }
  | { code: "support_request"; level: "concern"; evidenceIds: string[] }
  | { code: "prayer_concern"; level: "concern"; evidenceIds: string[]; count: number }
  | { code: "contact_request"; level: "watch"; evidenceIds: string[] }
  | { code: "prayer_watch"; level: "watch"; evidenceIds: string[]; count: number }
  | {
      code: "low_trend";
      level: "concern";
      evidenceIds: string[];
      recentAvg: number;
      priorAvg: number | null;
      recentCount: number;
      lowRatio: number;
    }
  | { code: "leader_capacity"; level: "watch"; evidenceIds: string[]; count: number }
  | {
      code: "attendance_drop";
      level: "watch" | "concern";
      evidenceIds: string[];
      eventKind: EventKind;
      priorAvg: number;
      recentAvg: number;
      dropPct: number;
    }
  | { code: "overdue_follow_ups"; level: "watch" | "concern"; evidenceIds: string[]; count: number; oldestDays: number };

export type SuggestionCode =
  | "contact_today"
  | "support_leader"
  | "open_with_checkin"
  | "consider_session"
  | "reach_absent"
  | "close_followups"
  | "member_contact"
  | "steady";

export interface CareStats {
  checkins: number;
  lowCheckins: number;
  avgComposite: number | null;
  openFollowUps: number;
  overdueFollowUps: number;
  openPrayers: number;
  sharedPrayers: number;
  latestAttendanceRate: number | null;
  hubRecords: number;
  crisisFlags: number;
  watchPrayers: number;
  concernPrayers: number;
  crisisPrayers: number;
}

export interface CareAnalysis {
  generatedAt: string;
  windowDays: number;
  severity: Severity;
  signals: Signal[];
  themes: { tag: string; count: number }[];
  suggestions: SuggestionCode[];
  stats: CareStats;
  suppressed: boolean;
  summary: LocalizedText;
}

export interface PulseWeek {
  start: string;
  count: number;
  avg: number | null;
}
