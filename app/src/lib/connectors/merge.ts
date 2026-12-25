import { countSnapshot, groupKey, membershipKey, personKey, signupKey } from "./canonical";
import type { ConnectorCounts, SourceSnapshot } from "./types";

export interface ExistingConnectorData {
  people: SourceSnapshot["people"];
  groups: SourceSnapshot["groups"];
  memberships: SourceSnapshot["memberships"];
  signups: SourceSnapshot["signups"];
}

export interface SnapshotDiff {
  incoming: ConnectorCounts;
  newCounts: ConnectorCounts;
  duplicateCounts: ConnectorCounts;
  additions: SourceSnapshot;
}

/** Split an incoming snapshot into additions and duplicates against the current store. Keys include the source. */
export function diffSnapshot(existing: ExistingConnectorData, incoming: SourceSnapshot): SnapshotDiff {
  const seenPeople = new Set(existing.people.map((p) => personKey(p.source, p.externalId)));
  const seenGroups = new Set(existing.groups.map((g) => groupKey(g.source, g.externalId)));
  const seenMemberships = new Set(existing.memberships.map((m) => membershipKey(m.source, m.groupExternalId, m.personExternalId)));
  const seenSignups = new Set(existing.signups.map((s) => signupKey(s.source, s.externalId)));

  const additions: SourceSnapshot = { source: incoming.source, people: [], groups: [], memberships: [], signups: [] };
  const duplicateCounts: ConnectorCounts = { people: 0, groups: 0, memberships: 0, signups: 0 };

  for (const person of incoming.people) {
    const key = personKey(person.source, person.externalId);
    if (seenPeople.has(key)) duplicateCounts.people++;
    else {
      seenPeople.add(key);
      additions.people.push(person);
    }
  }
  for (const group of incoming.groups) {
    const key = groupKey(group.source, group.externalId);
    if (seenGroups.has(key)) duplicateCounts.groups++;
    else {
      seenGroups.add(key);
      additions.groups.push(group);
    }
  }
  for (const membership of incoming.memberships) {
    const key = membershipKey(membership.source, membership.groupExternalId, membership.personExternalId);
    if (seenMemberships.has(key)) duplicateCounts.memberships++;
    else {
      seenMemberships.add(key);
      additions.memberships.push(membership);
    }
  }
  for (const signup of incoming.signups) {
    const key = signupKey(signup.source, signup.externalId);
    if (seenSignups.has(key)) duplicateCounts.signups++;
    else {
      seenSignups.add(key);
      additions.signups.push(signup);
    }
  }

  return {
    incoming: countSnapshot(incoming),
    newCounts: countSnapshot(additions),
    duplicateCounts,
    additions,
  };
}
