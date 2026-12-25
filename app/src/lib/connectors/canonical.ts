import type { ConnectorCounts, SourceId, SourceSnapshot } from "./types";

export function normalizeEmail(value: string | null | undefined): string | null {
  const email = (value ?? "").trim().toLowerCase();
  return email || null;
}

/** Keep a leading plus; strip spaces, hyphens and parentheses. */
export function normalizePhone(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const phone = raw.replace(/[\s()\-]/g, "");
  return /\d/.test(phone) ? phone : null;
}

export function personKey(source: SourceId, externalId: string): string {
  return `${source}:${externalId}`;
}

export function groupKey(source: SourceId, externalId: string): string {
  return `${source}:${externalId}`;
}

export function signupKey(source: SourceId, externalId: string): string {
  return `${source}:${externalId}`;
}

export function membershipKey(source: SourceId, groupExternalId: string, personExternalId: string): string {
  return `${source}:${groupExternalId}:${personExternalId}`;
}

export function countSnapshot(snapshot: SourceSnapshot): ConnectorCounts {
  return {
    people: snapshot.people.length,
    groups: snapshot.groups.length,
    memberships: snapshot.memberships.length,
    signups: snapshot.signups.length,
  };
}
