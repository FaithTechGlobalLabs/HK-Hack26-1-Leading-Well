import { parseCsvObjects } from "../csv";
import { groupKey, membershipKey, normalizeEmail, normalizePhone, personKey, signupKey } from "./canonical";
import type { SourceGroup, SourceId, SourceMembership, SourcePerson, SourceSignup, SourceSnapshot } from "./types";

export interface ParsedSource {
  snapshot: SourceSnapshot;
  warnings: string[];
}

export interface ConnectorAdapter {
  id: SourceId;
  labelKey: string;
  hintKey: string;
  files: readonly string[];
  parse(files: Record<string, string>): SourceSnapshot;
  parseWithWarnings(files: Record<string, string>): ParsedSource;
}

const GOOGLE_FILES = [
  "google-forms-signups.csv",
  "google-sheets-people.csv",
  "google-sheets-groups.csv",
  "google-sheets-memberships.csv",
] as const;
const TYPEFORM_FILES = ["typeform-signups.csv"] as const;
const ROCK_FILES = ["rock-people.csv", "rock-groups.csv", "rock-memberships.csv"] as const;

function trimmed(value: string | undefined): string | null {
  const s = (value ?? "").trim();
  return s || null;
}

function rowWarning(warnings: string[], file: string, index: number, message: string) {
  warnings.push(`${file} row ${index + 2}: ${message}`);
}

function readRows(
  csv: string | undefined,
  file: string,
  required: readonly string[],
  warnings: string[],
): Record<string, string>[] {
  if (!csv) return [];
  const rows = parseCsvObjects(csv);
  if (!rows.length) return [];
  const missing = required.filter((column) => !(column in rows[0]));
  if (missing.length) {
    warnings.push(`${file}: missing required column${missing.length > 1 ? "s" : ""} ${missing.join(", ")}`);
    return [];
  }
  return rows;
}

function parseTimestamp(value: string | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function parsePeople(csv: string | undefined, source: SourceId, file: string, warnings: string[]): SourcePerson[] {
  const rows = readRows(csv, file, ["person_id", "full_name"], warnings);
  const people: SourcePerson[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const externalId = row.person_id?.trim() ?? "";
    const fullName = row.full_name?.trim() ?? "";
    if (!externalId) return rowWarning(warnings, file, i, "missing person_id, row skipped");
    if (!fullName) return rowWarning(warnings, file, i, "missing full_name, row skipped");
    const key = personKey(source, externalId);
    if (seen.has(key)) return rowWarning(warnings, file, i, `duplicate person_id ${externalId}, row skipped`);
    seen.add(key);
    people.push({
      source,
      externalId,
      fullName,
      email: normalizeEmail(row.email),
      phone: normalizePhone(row.phone),
      ministry: trimmed(row.ministry),
    });
  });
  return people;
}

function parseGroups(csv: string | undefined, source: SourceId, file: string, warnings: string[]): SourceGroup[] {
  const rows = readRows(csv, file, ["group_id", "name"], warnings);
  const groups: SourceGroup[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const externalId = row.group_id?.trim() ?? "";
    const name = row.name?.trim() ?? "";
    if (!externalId) return rowWarning(warnings, file, i, "missing group_id, row skipped");
    if (!name) return rowWarning(warnings, file, i, "missing name, row skipped");
    const key = groupKey(source, externalId);
    if (seen.has(key)) return rowWarning(warnings, file, i, `duplicate group_id ${externalId}, row skipped`);
    seen.add(key);
    groups.push({
      source,
      externalId,
      name,
      ministry: trimmed(row.ministry),
      leaderExternalId: trimmed(row.leader_id),
      leaderName: trimmed(row.leader_name),
    });
  });
  return groups;
}

function parseMemberships(
  csv: string | undefined,
  source: SourceId,
  file: string,
  people: readonly SourcePerson[],
  groups: readonly SourceGroup[],
  warnings: string[],
): SourceMembership[] {
  const rows = readRows(csv, file, ["group_id", "person_id"], warnings);
  const personIds = new Set(people.map((p) => p.externalId));
  const groupIds = new Set(groups.map((g) => g.externalId));
  const memberships: SourceMembership[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const groupExternalId = row.group_id?.trim() ?? "";
    const personExternalId = row.person_id?.trim() ?? "";
    if (!groupExternalId) return rowWarning(warnings, file, i, "missing group_id, row skipped");
    if (!personExternalId) return rowWarning(warnings, file, i, "missing person_id, row skipped");
    if (!groupIds.has(groupExternalId)) {
      return rowWarning(warnings, file, i, `unknown group_id ${groupExternalId}, row skipped`);
    }
    if (!personIds.has(personExternalId)) {
      return rowWarning(warnings, file, i, `unknown person_id ${personExternalId}, row skipped`);
    }
    const key = membershipKey(source, groupExternalId, personExternalId);
    if (seen.has(key)) return rowWarning(warnings, file, i, `duplicate membership ${groupExternalId}/${personExternalId}, row skipped`);
    seen.add(key);
    memberships.push({ source, groupExternalId, personExternalId });
  });
  return memberships;
}

function parseSignups(
  csv: string | undefined,
  source: SourceId,
  file: string,
  defaultFormName: string,
  warnings: string[],
): SourceSignup[] {
  const rows = readRows(csv, file, ["response_id", "submitted_at", "full_name"], warnings);
  const signups: SourceSignup[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const externalId = row.response_id?.trim() ?? "";
    const personName = row.full_name?.trim() ?? "";
    if (!externalId) return rowWarning(warnings, file, i, "missing response_id, row skipped");
    if (!personName) return rowWarning(warnings, file, i, "missing full_name, row skipped");
    const submittedAt = parseTimestamp(row.submitted_at);
    if (!submittedAt) return rowWarning(warnings, file, i, "invalid submitted_at, row skipped");
    const key = signupKey(source, externalId);
    if (seen.has(key)) return rowWarning(warnings, file, i, `duplicate response_id ${externalId}, row skipped`);
    seen.add(key);
    signups.push({
      source,
      externalId,
      formName: trimmed(row.form_name) ?? defaultFormName,
      submittedAt,
      personName,
      email: normalizeEmail(row.email),
      ministry: trimmed(row.ministry),
    });
  });
  return signups;
}

function buildGoogle(files: Record<string, string>): ParsedSource {
  const source: SourceId = "google";
  const warnings: string[] = [];
  const people = parsePeople(files["google-sheets-people.csv"], source, "google-sheets-people.csv", warnings);
  const groups = parseGroups(files["google-sheets-groups.csv"], source, "google-sheets-groups.csv", warnings);
  const memberships = parseMemberships(
    files["google-sheets-memberships.csv"],
    source,
    "google-sheets-memberships.csv",
    people,
    groups,
    warnings,
  );
  const signups = parseSignups(files["google-forms-signups.csv"], source, "google-forms-signups.csv", "Google Form", warnings);
  return { snapshot: { source, people, groups, memberships, signups }, warnings };
}

function buildTypeform(files: Record<string, string>): ParsedSource {
  const source: SourceId = "typeform";
  const warnings: string[] = [];
  const signups = parseSignups(files["typeform-signups.csv"], source, "typeform-signups.csv", "Typeform", warnings);
  return { snapshot: { source, people: [], groups: [], memberships: [], signups }, warnings };
}

function buildRock(files: Record<string, string>): ParsedSource {
  const source: SourceId = "rock_rms";
  const warnings: string[] = [];
  const people = parsePeople(files["rock-people.csv"], source, "rock-people.csv", warnings);
  const groups = parseGroups(files["rock-groups.csv"], source, "rock-groups.csv", warnings);
  const memberships = parseMemberships(
    files["rock-memberships.csv"],
    source,
    "rock-memberships.csv",
    people,
    groups,
    warnings,
  );
  return { snapshot: { source, people, groups, memberships, signups: [] }, warnings };
}

function defineAdapter(
  id: SourceId,
  files: readonly string[],
  build: (files: Record<string, string>) => ParsedSource,
): ConnectorAdapter {
  return {
    id,
    labelKey: `connectors.${id}.label`,
    hintKey: `connectors.${id}.hint`,
    files,
    parse: (input) => build(input).snapshot,
    parseWithWarnings: (input) => build(input),
  };
}

export const CONNECTOR_ADAPTERS: readonly ConnectorAdapter[] = [
  defineAdapter("google", GOOGLE_FILES, buildGoogle),
  defineAdapter("typeform", TYPEFORM_FILES, buildTypeform),
  defineAdapter("rock_rms", ROCK_FILES, buildRock),
];

const BY_ID: Record<SourceId, ConnectorAdapter> = Object.fromEntries(
  CONNECTOR_ADAPTERS.map((adapter) => [adapter.id, adapter]),
) as Record<SourceId, ConnectorAdapter>;

export function getConnectorAdapter(source: SourceId): ConnectorAdapter {
  return BY_ID[source];
}
