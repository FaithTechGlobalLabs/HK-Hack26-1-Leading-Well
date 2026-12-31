import type {
  CareLink,
  ConnectorRun,
  Evidence,
  FollowUpStatus,
  FollowUpStatusChange,
  NewEvidence,
  WhatsAppLeaderBinding,
} from "./types";

export interface FollowUpStatusUpdate {
  status: FollowUpStatus;
  contactedAt: string | null;
  completedAt: string | null;
  statusHistory: FollowUpStatusChange[];
}

export interface WhatsAppBindingUserState {
  active: WhatsAppLeaderBinding | null;
  pending: { code: string; expiresAt: string } | null;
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
  incrementPrayerSupport(prayerId: string): Promise<number>;
  resolveSupportRequest(id: string, resolvedAt: string): Promise<void>;
  listConnectorRuns(churchId: string): Promise<ConnectorRun[]>;
  recordConnectorRun(run: ConnectorRun): Promise<void>;
  getActiveWhatsAppBindingByPhone(phoneE164: string): Promise<WhatsAppLeaderBinding | null>;
  getWhatsAppBindingStateForUser(userId: string, now?: string): Promise<WhatsAppBindingUserState>;
  savePendingWhatsAppCode(input: {
    userId: string;
    churchId: string;
    code: string;
    expiresAt: string;
    now: string;
  }): Promise<void>;
  /** Atomically consumes a pending code once and activates it for phoneE164. False when invalid, expired or already used. */
  completeWhatsAppLink(input: { code: string; phoneE164: string; now: string }): Promise<boolean>;
  revokeWhatsAppBindingsForUser(userId: string, now: string): Promise<void>;
}
