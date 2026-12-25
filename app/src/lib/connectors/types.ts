export type SourceId = "google" | "typeform" | "rock_rms";

export interface SourcePerson {
  source: SourceId;
  externalId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  ministry: string | null;
}

export interface SourceGroup {
  source: SourceId;
  externalId: string;
  name: string;
  ministry: string | null;
  leaderExternalId: string | null;
  leaderName: string | null;
}

export interface SourceMembership {
  source: SourceId;
  groupExternalId: string;
  personExternalId: string;
}

export interface SourceSignup {
  source: SourceId;
  externalId: string;
  formName: string;
  submittedAt: string;
  personName: string;
  email: string | null;
  ministry: string | null;
}

export interface SourceSnapshot {
  source: SourceId;
  people: SourcePerson[];
  groups: SourceGroup[];
  memberships: SourceMembership[];
  signups: SourceSignup[];
}

export interface ConnectorCounts {
  people: number;
  groups: number;
  memberships: number;
  signups: number;
}

export interface ConnectorPreview {
  source: SourceId;
  labelKey: string;
  counts: ConnectorCounts;
  newCounts: ConnectorCounts;
  duplicateCounts: ConnectorCounts;
  sample: { people: SourcePerson[]; groups: SourceGroup[]; signups: SourceSignup[] };
  warnings: string[];
}

export interface ConnectorImportResult {
  source: SourceId;
  at: string;
  runId: string;
  imported: ConnectorCounts;
  skippedDuplicates: ConnectorCounts;
}

export interface ConnectorSourceStatus {
  source: SourceId;
  connectedAt: string | null;
  lastRunAt: string | null;
  lastResult: ConnectorImportResult | null;
}

export interface ConnectorSourceState {
  source: SourceId;
  connectedAt: string | null;
  lastRunAt: string | null;
}

export interface ConnectorStoreSnapshot {
  sources: ConnectorSourceStatus[];
  people: SourcePerson[];
  groups: SourceGroup[];
  memberships: SourceMembership[];
  signups: SourceSignup[];
  runs: ConnectorImportResult[];
}

export interface ConnectorRepo {
  listSources(): Promise<ConnectorSourceStatus[]>;
  preview(source: SourceId): Promise<ConnectorPreview>;
  importSample(source: SourceId): Promise<ConnectorImportResult>;
  snapshot(): Promise<ConnectorStoreSnapshot>;
}
