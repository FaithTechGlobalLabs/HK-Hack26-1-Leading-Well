import type {
  CareLink,
  ConnectorRun,
  Evidence,
  FollowUpStatus,
  FollowUpStatusChange,
  NewEvidence,
} from "./types";

export interface FollowUpStatusUpdate {
  status: FollowUpStatus;
  contactedAt: string | null;
  completedAt: string | null;
  statusHistory: FollowUpStatusChange[];
}

export interface PrayerEngagement {
  count: number;
  reacted: boolean;
  seenCount: number;
}

export interface TogglePrayerReactionResult {
  ok: boolean;
  reacted?: boolean;
  count?: number;
}

/** Reaction timestamp with no actor reference or prayer identifier. */
export interface ReactionEvent {
  groupId: string;
  occurredAt: string;
}

export interface CareRepo {
  getCareLink(token: string): Promise<CareLink | null>;
  getCareLinkForGroup(groupId: string): Promise<CareLink | null>;
  listGroupEvidence(groupId: string): Promise<Evidence[]>;
  listMemberPrayers?(token: string): Promise<Evidence[]>;
  listChurchEvidence(churchId: string): Promise<Evidence[]>;
  appendEvidence(items: NewEvidence[], opts?: { token?: string }): Promise<{ inserted: number; skipped: number }>;
  updateFollowUp(id: string, update: FollowUpStatusUpdate): Promise<void>;
  updateOutreachConfirmation(id: string, outreachConfirmedAt: string): Promise<string>;
  updatePrayerStatus(id: string, status: "open" | "answered", answeredAt: string | null): Promise<void>;
  togglePrayerReaction(prayerId: string, actorRef: string, opts?: { token?: string }): Promise<TogglePrayerReactionResult>;
  recordPrayerViews(prayerIds: readonly string[], actorRef: string, opts: { token: string }): Promise<number>;
  getPrayerEngagement(
    prayerIds: readonly string[],
    actorRef: string | null,
    opts?: { token?: string; groupId?: string },
  ): Promise<Record<string, PrayerEngagement>>;
  listReactionEvents(opts: { groupId?: string; churchId?: string }): Promise<ReactionEvent[]>;
  resolveSupportRequest(id: string, resolvedAt: string): Promise<void>;
  listConnectorRuns(churchId: string): Promise<ConnectorRun[]>;
  recordConnectorRun(run: ConnectorRun): Promise<void>;
}
